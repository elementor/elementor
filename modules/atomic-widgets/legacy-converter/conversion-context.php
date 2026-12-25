<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Promotions\Atomic_Pro_Promotion_Element_Base;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\Mcp\Abilities\Utils\Css_Variants_Builder;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * What every mapper needs: building atomic nodes from plain settings and CSS, reading a legacy element's CSS,
 * and the report.
 */
class Conversion_Context {
	const ELEMENT_TYPES = [ 'e-flexbox', 'e-div-block' ];
	const LOCAL_STYLE_LABEL = 'local';
	const LOCAL_STYLE_TYPE = 'class';

	private Conversion_Report $report;
	private ?Plain_Values_Resolver $resolver = null;
	private ?Css_Variants_Builder $variants_builder = null;

	private bool $in_widget = false;

	const PADDED_CONTAINERS = [ 'e-div-block', 'e-flexbox', 'e-grid', 'e-list-item-content', 'e-form' ];

	/**
	 * @var string[] Notes for the legacy element being mapped right now; the converter moves them into the report.
	 */
	private array $notes = [];

	public function __construct( Conversion_Report $report ) {
		$this->report = $report;
	}

	public function get_report(): Conversion_Report {
		return $this->report;
	}

	public function note( string $note ): void {
		$this->notes[] = $note;
	}

	public function take_notes(): array {
		$notes = $this->notes;
		$this->notes = [];

		return $notes;
	}

	public function create_legacy_instance( array $node ): ?Element_Base {
		return Plugin::$instance->elements_manager->create_element_instance( $node );
	}

	/**
	 * Builds an atomic node. Plain settings go through the atomic plain-value resolvers; a value that has a
	 * `$$type` already is kept as it is. Settings the element's schema doesn't know are dropped with a note.
	 *
	 * @param string $type  An atomic element (`e-flexbox`) or widget (`e-heading`) type.
	 * @param array  $plain_settings
	 * @param string $css   CSS in the `Css_Variants_Builder` format, written into one local style.
	 * @param array  $children
	 */
	/**
	 * Names a node for the panel: the editor lists an element's children (carousel slides, accordion items, list
	 * items, form fields…) by `editor_settings.title`, and shows an empty row without one. A blank title falls back
	 * to the numbered one the editor would give a new child.
	 */
	public static function named( array $node, string $title, string $fallback = '' ): array {
		$title = trim( preg_replace( '/\s+/u', ' ', html_entity_decode( wp_strip_all_tags( $title ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ) ) );

		if ( '' === $title || preg_replace( '/[\s\x{00A0}]+/u', '', $title ) === '' ) {
			$title = $fallback;
		}

		if ( '' !== $title ) {
			$node['editor_settings']['title'] = mb_substr( $title, 0, 60 );
		}

		return $node;
	}

	public function make_node( string $type, array $plain_settings, string $css = '', array $children = [], ?string $id = null ): array {
		$id = $id ?? self::generate_id();
		$is_element = self::is_element_type( $type );

		if ( $this->in_widget && in_array( $type, self::PADDED_CONTAINERS, true ) && ! self::has_desktop_padding( $css ) ) {
			$css = trim( 'padding: 0px; ' . $css );
		}

		$node = [
			'id' => $id,
			'elType' => $is_element ? $type : 'widget',
			'settings' => $this->resolve_settings( $type, $plain_settings ),
			'elements' => $children,
			'styles' => [],
			'editor_settings' => [],
		];

		if ( ! $is_element ) {
			$node['widgetType'] = $type;
		}

		if ( '' !== trim( $css ) ) {
			$this->attach_local_style( $node, $css );
		}

		return $node;
	}

	/**
	 * While a widget mapper runs. The containers it builds are parts of one legacy widget, which have no padding;
	 * the atomic ones come with 10px.
	 */
	public function set_in_widget( bool $in_widget ): void {
		$this->in_widget = $in_widget;
	}

	private static function has_desktop_padding( string $css ): bool {
		$desktop = preg_split( '/\s(?:&:|@media)/', $css, 2 )[0];

		return (bool) preg_match( '/(^|[;\s])padding(-[a-z-]+)?\s*:/', $desktop );
	}

	public static function generate_id(): string {
		return strtolower( Utils::generate_random_string() );
	}

	private function resolve_settings( string $type, array $plain_settings ): array {
		$schema = $this->get_props_schema( $type );
		$settings = [];

		foreach ( $plain_settings as $key => $value ) {
			if ( null === $value || '' === $value ) {
				continue;
			}

			if ( ! isset( $schema[ $key ] ) ) {
				$this->note( sprintf( '%s has no "%s" setting', $type, $key ) );
				continue;
			}

			$resolved = is_array( $value ) && isset( $value['$$type'] )
				? $value
				: $this->get_resolver()->resolve( $value, $schema[ $key ] );

			if ( null === $resolved ) {
				$this->note( sprintf( 'Could not convert the "%s" value of %s', $key, $type ) );
				continue;
			}

			$settings[ $key ] = $resolved;
		}

		// The same validation and sanitizing the document runs on save; failing here keeps this one element
		// legacy instead of failing the whole save, and the sanitized settings are what a save would keep.
		$result = Props_Parser::make( $schema )->parse( $settings );

		if ( ! $result->is_valid() ) {
			throw new \UnexpectedValueException( esc_html( sprintf( 'Invalid %s settings: %s', $type, $result->errors()->to_string() ) ) );
		}

		return $result->unwrap();
	}

	private function attach_local_style( array &$node, string $css ): void {
		$warnings = Warnings_Bag::make();
		$built = $this->get_variants_builder()->build_style( $css, $node['id'], $warnings );

		foreach ( $warnings->all() as $warning ) {
			$this->note( self::describe_style_warning( $warning ) );
		}

		if ( null !== $built['error'] ) {
			$this->note( 'Styles were not converted: ' . $built['error'] );
			return;
		}

		$variants = $built['style']['variants'] ?? [];

		if ( empty( $variants ) ) {
			return;
		}

		$style_id = 'e-' . $node['id'] . '-' . substr( md5( $css ), 0, 7 );

		$node['styles'][ $style_id ] = [
			'id' => $style_id,
			'label' => self::LOCAL_STYLE_LABEL,
			'type' => self::LOCAL_STYLE_TYPE,
			'variants' => $variants,
		];

		$node['settings']['classes'] = [
			'$$type' => 'classes',
			'value' => [ $style_id ],
		];
	}

	/**
	 * The builder's warnings are written for AI agents; the report needs one short line a person can read.
	 */
	private static function describe_style_warning( array $warning ): string {
		$declarations = self::warning_declarations( $warning );

		$list = empty( $declarations ) ? '' : ': ' . implode( ' ', $declarations );

		switch ( $warning['code'] ) {
			case Css_Variants_Builder::CUSTOM_CSS_FALLBACK_CODE:
				return 'Kept as custom CSS (no Style panel control)' . $list;
			case Css_Variants_Builder::UNKNOWN_VARIABLE_CODE:
				return 'Uses a CSS variable the site does not define' . $list;
			case Css_Variants_Builder::UNSUPPORTED_CSS_CODE:
				return 'Style not supported' . $list;
			default:
				return preg_replace( '/^\[[^\]]+\]\s*/', '', (string) $warning['message'] );
		}
	}

	/**
	 * The CSS declarations a builder warning is about, each ending in ";": from the warning's data when the builder
	 * attached them, else picked out of the (translated) message.
	 *
	 * @return string[]
	 */
	private static function warning_declarations( array $warning ): array {
		if ( ! empty( $warning['data']['declarations'] ) && is_array( $warning['data']['declarations'] ) ) {
			return array_map( fn( $declaration ) => rtrim( trim( (string) $declaration ), ';' ) . ';', $warning['data']['declarations'] );
		}

		$declarations = [];
		preg_match_all( '/([a-z-]+:\s*[^;]+;)/', (string) $warning['message'], $matches );

		foreach ( $matches[1] ?? [] as $declaration ) {
			// Sentences in the message ("…: none is meant to be…") also look like declarations; keep CSS-shaped ones.
			if ( ! preg_match( '/\s(is|are|be|only|if)\s/', $declaration ) ) {
				$declarations[] = $declaration;
			}
		}

		return $declarations;
	}

	/**
	 * Atomic elements (flexbox, list, accordion, form…) are saved with their own `elType`; atomic widgets with
	 * `elType: widget`.
	 */
	public static function is_element_type( string $type ): bool {
		return in_array( $type, self::ELEMENT_TYPES, true )
			|| null !== Plugin::$instance->elements_manager->get_element_types( $type );
	}

	/**
	 * Whether this site registers the atomic type: Pro adds some (carousel, form fields, loop). Without Pro, core
	 * registers a promotion placeholder under some of those types (`e-carousel`, `e-collection-loop`, `e-form`); a
	 * placeholder has none of the real element's settings and is not the type.
	 */
	public static function has_type( string $type ): bool {
		$element = Plugin::$instance->elements_manager->get_element_types( $type );

		if ( $element instanceof Atomic_Pro_Promotion_Element_Base ) {
			return false;
		}

		return self::is_element_type( $type ) || null !== Plugin::$instance->widgets_manager->get_widget_types( $type );
	}

	private function get_props_schema( string $type ): array {
		$class = self::is_element_type( $type )
			? Plugin::$instance->elements_manager->get_element_types( $type )
			: Plugin::$instance->widgets_manager->get_widget_types( $type );

		return $class ? $class::get_props_schema() : [];
	}

	private function get_resolver(): Plain_Values_Resolver {
		if ( null === $this->resolver ) {
			$this->resolver = Atomic_Widgets_Module::instance()->get_settings_plain_values_resolver();
		}

		return $this->resolver;
	}

	private function get_variants_builder(): Css_Variants_Builder {
		if ( null === $this->variants_builder ) {
			$this->variants_builder = Css_Variants_Builder::make();
		}

		return $this->variants_builder;
	}
}
