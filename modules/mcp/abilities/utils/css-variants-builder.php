<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Widget_Styles;
use Elementor\Modules\Variables\Services\Variables_Service;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Converts one CSS string, with `@media(--breakpoint) {…}` and `&:state {…}` blocks, into style variants and the
 * warnings an agent needs about it. `style` in build-composition and manage-elements goes through it, and so does
 * Elementor Pro's `manage-widget` for definition styles: keep the signatures, and deprecate before changing them.
 */
class Css_Variants_Builder {
	const UNSUPPORTED_CSS_CODE = 'unsupported_css';
	const UNKNOWN_VARIABLE_CODE = 'unknown_variable';
	const CUSTOM_CSS_FALLBACK_CODE = 'custom_css_fallback';
	const PARSE_ERROR_MESSAGE = 'CSS parse error.';

	private const LICENSE_FILTER_STYLE_ID = 'local';
	private const SNIPPET_MAX_LENGTH = 200;
	private const SNIPPET_ELLIPSIS = '...';
	private const VARIABLE_REFERENCE_PATTERN = '/var\(\s*--([A-Za-z0-9_-]+)/';
	private const DECLARATION_SEPARATOR_PATTERN = '/;\s*/';

	private Css_Converter $css_converter;
	private array $active_breakpoints;
	private ?Variables_Service $variables_service;
	private bool $reports_custom_css_fallback = true;

	public function __construct( Css_Converter $css_converter, array $active_breakpoints, ?Variables_Service $variables_service = null ) {
		$this->css_converter = $css_converter;
		$this->active_breakpoints = $active_breakpoints;
		$this->variables_service = $variables_service;
	}

	/**
	 * The site's converter, with the active kit's variables so `var(--label)` keeps its variable reference.
	 */
	public static function make(): self {
		$variables_service = Css_Converter_Factory::create_variables_service();

		return new self(
			Css_Converter_Factory::create( $variables_service ),
			array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() ),
			$variables_service
		);
	}

	/**
	 * For styles nobody edits in the Style panel (a widget definition's defaults and presets), where custom CSS
	 * is as good as a style prop. Dropped and unknown-variable declarations are still reported.
	 */
	public function without_custom_css_fallback_warning(): self {
		$builder = clone $this;
		$builder->reports_custom_css_fallback = false;

		return $builder;
	}

	/**
	 * Variants keep `null_props` (from `prop: null`) so a caller can merge them into existing variants.
	 *
	 * @return array{error: ?string, variants: array[], affected_breakpoints: string[], removal_breakpoints: string[]}
	 */
	public function build( string $css, string $config_id, Warnings_Bag $warnings ): array {
		$parse_results = new Bulk_Operations_Result();
		$parsed = Style_Variants_Merger::parse_css_string(
			$css,
			$this->active_breakpoints,
			0,
			'update',
			$parse_results,
			fn() => $this->css_converter
		);

		if ( null === $parsed ) {
			return [
				'error' => $parse_results->to_array()['results'][0]['message'] ?? self::PARSE_ERROR_MESSAGE,
				'variants' => [],
				'affected_breakpoints' => [],
				'removal_breakpoints' => [],
			];
		}

		$built = Style_Variants_Merger::build_variants_with_fallback_css( $parsed['breakpoint_blocks'], $this->css_converter );
		$unknown_variables = $this->find_unknown_variables( $css );

		$this->report_fallback_css( $built['variants'], $built['fallback_css'], $unknown_variables, $config_id, $warnings );
		$this->warn_about_unknown_variables( $unknown_variables, $config_id, $warnings );

		return [
			'error' => null,
			'variants' => $built['variants'],
			'affected_breakpoints' => array_column( $parsed['breakpoint_blocks'], 'breakpoint' ),
			'removal_breakpoints' => $parsed['removal_breakpoints'],
		];
	}

	/**
	 * A whole style, as `style` writes it on an element that has no local style yet: no `null_props`, no empty variants.
	 *
	 * @return array{error: ?string, style: ?array{variants: array[]}}
	 */
	public function build_style( string $css, string $config_id, Warnings_Bag $warnings ): array {
		$built = $this->build( $css, $config_id, $warnings );

		if ( null !== $built['error'] ) {
			return [
				'error' => $built['error'],
				'style' => null,
			];
		}

		return [
			'error' => null,
			'style' => [
				'variants' => Style_Variants_Merger::apply_mode( [], $built['variants'], 'replace', $built['affected_breakpoints'] ),
			],
		];
	}

	/**
	 * Declarations the converter can't express as style props are stored as `custom_css`, which is dropped without
	 * a license that allows it. Dropped ones are reported as unsupported; kept ones render but the Style panel can't edit them.
	 *
	 * @param array[]            $variants
	 * @param array<int, string> $fallback_css      Per variant index, CSS the converter could not convert natively.
	 * @param string[]           $unknown_variables Reported on their own, so left out of the kept list.
	 */
	private function report_fallback_css( array $variants, array $fallback_css, array $unknown_variables, string $config_id, Warnings_Bag $warnings ): void {
		if ( empty( $fallback_css ) ) {
			return;
		}

		$kept_variants = Atomic_Widget_Styles::get_license_based_filtered_styles(
			[ self::LICENSE_FILTER_STYLE_ID => [ 'variants' => array_intersect_key( $variants, $fallback_css ) ] ]
		)[ self::LICENSE_FILTER_STYLE_ID ]['variants'];

		$dropped_css = [];
		$dropped_declarations = [];
		$kept_declarations = [];

		foreach ( $fallback_css as $index => $css ) {
			if ( empty( $kept_variants[ $index ]['custom_css'] ) ) {
				$dropped_css[] = $css;
				$dropped_declarations = array_merge( $dropped_declarations, $this->split_declarations( $css ) );
				continue;
			}

			$kept_declarations = array_merge( $kept_declarations, $this->without_variable_references( $this->split_declarations( $css ), $unknown_variables ) );
		}

		if ( ! empty( $dropped_css ) ) {
			$warnings->add(
				self::UNSUPPORTED_CSS_CODE,
				sprintf(
					/* translators: %s: CSS declarations that were not saved */
					__( 'These CSS properties or values are not supported and were not saved: %s', 'elementor' ),
					self::truncate_css_snippet( implode( ' ', $dropped_css ) )
				),
				$config_id,
				[ 'declarations' => array_values( array_unique( $dropped_declarations ) ) ]
			);
		}

		if ( $this->reports_custom_css_fallback && ! empty( $kept_declarations ) ) {
			$warnings->add(
				self::CUSTOM_CSS_FALLBACK_CODE,
				sprintf(
					/* translators: %s: CSS declarations saved as custom CSS */
					__( 'Saved as custom CSS and rendered as written; no action needed. They have no Style panel control, so change them only if the user needs to edit them in the panel, and don\'t swap in lookalikes: text-align left/right differ from start/end in right-to-left languages, and box-shadow: none is meant to be custom CSS. %s', 'elementor' ),
					self::truncate_css_snippet( implode( '; ', array_unique( $kept_declarations ) ) . ';' )
				),
				$config_id,
				[ 'declarations' => array_values( array_unique( $kept_declarations ) ) ]
			);
		}
	}

	/**
	 * @return string[]
	 */
	private function split_declarations( string $css ): array {
		$declarations = preg_split( self::DECLARATION_SEPARATOR_PATTERN, $css );

		return is_array( $declarations ) ? array_values( array_filter( array_map( 'trim', $declarations ) ) ) : [];
	}

	/**
	 * @param string[] $declarations
	 * @param string[] $references
	 * @return string[]
	 */
	private function without_variable_references( array $declarations, array $references ): array {
		if ( empty( $references ) ) {
			return $declarations;
		}

		return array_values( array_filter(
			$declarations,
			fn( string $declaration ) => empty( array_intersect( $this->find_variable_references( $declaration ), $references ) )
		) );
	}

	/**
	 * @return string[]
	 */
	private function find_unknown_variables( string $css ): array {
		if ( null === $this->variables_service ) {
			return [];
		}

		return array_values( array_filter(
			array_unique( $this->find_variable_references( $css ) ),
			fn( string $reference ) => null === $this->variables_service->find_by_label_or_id( $reference )
		) );
	}

	/**
	 * @return string[]
	 */
	private function find_variable_references( string $css ): array {
		return preg_match_all( self::VARIABLE_REFERENCE_PATTERN, $css, $matches ) ? $matches[1] : [];
	}

	/**
	 * @param string[] $unknown_variables
	 */
	private function warn_about_unknown_variables( array $unknown_variables, string $config_id, Warnings_Bag $warnings ): void {
		if ( empty( $unknown_variables ) ) {
			return;
		}

		$warnings->add(
			self::UNKNOWN_VARIABLE_CODE,
			sprintf(
				/* translators: %s: Comma-separated var() references */
				__( 'No Elementor variable matches %s. The declaration was kept as plain CSS and only works if that CSS custom property is defined elsewhere on the page; otherwise the browser ignores it. Use an existing variable from elementor://global-variables or create one with elementor-manage-global-variable.', 'elementor' ),
				implode( ', ', array_map( fn( string $reference ) => 'var(--' . $reference . ')', $unknown_variables ) )
			),
			$config_id
		);
	}

	private static function truncate_css_snippet( string $css ): string {
		$css = trim( preg_replace( '/\s+/', ' ', $css ) ?? $css );

		if ( strlen( $css ) <= self::SNIPPET_MAX_LENGTH ) {
			return $css;
		}

		return substr( $css, 0, self::SNIPPET_MAX_LENGTH - strlen( self::SNIPPET_ELLIPSIS ) ) . self::SNIPPET_ELLIPSIS;
	}
}
