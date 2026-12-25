<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Core\Files\CSS\Base as Css_Base;
use Elementor\Core\Frontend\Performance;
use Elementor\Element_Base;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders one legacy element's style controls the same way the post CSS file does, but keeps the rules in memory
 * instead of writing a file, so the converter can read them back per breakpoint and per selector.
 */
class Legacy_Css_Collector extends Css_Base {
	const WRAPPER = '.legacy-wrapper';
	const DESKTOP = 'desktop';

	public function __construct() {
		parent::__construct( 'legacy-converter.css' );
	}

	public function get_name() {
		return 'legacy-converter';
	}

	protected function get_file_handle_id() {
		return 'legacy-converter';
	}

	protected function render_css() {}

	/**
	 * @return array<int, array{selector: string, breakpoint: ?string, declarations: array<string, string>, wider_only: bool}>
	 *         `selector` is relative to the element wrapper ('' is the wrapper itself); `breakpoint` is null when
	 *         the media query matches no active breakpoint.
	 */
	public static function collect( Element_Base $element ): array {
		$collector = new self();

		// Read controls the way the post CSS file does (`parse_content()`): with the frontend's separate style
		// controls, and with the responsive controls expanded into their `_tablet` / `_mobile` copies.
		$breakpoints = Plugin::$instance->breakpoints;
		$duplication_mode = $breakpoints->get_responsive_control_duplication_mode();

		Performance::set_use_style_controls( true );
		$breakpoints->set_responsive_control_duplication_mode( $collector->get_responsive_control_duplication_mode() );

		try {
			$collector->add_controls_stack_style_rules(
				$element,
				$collector->get_style_controls( $element, null, $element->get_parsed_dynamic_settings() ),
				$element->get_settings(),
				[ '{{ID}}', '{{WRAPPER}}' ],
				[ $element->get_id(), self::WRAPPER ]
			);
		} finally {
			$breakpoints->set_responsive_control_duplication_mode( $duplication_mode );
			Performance::set_use_style_controls( false );
		}

		$rules = [];

		foreach ( $collector->get_stylesheet()->get_rules() as $query_hash => $selectors ) {
			$breakpoint = self::query_hash_to_breakpoint( (string) $query_hash );

			foreach ( $selectors as $selector => $declarations ) {
				foreach ( self::split_selector_list( (string) $selector ) as $single_selector ) {
					$rule = self::resolve_direction( $single_selector, $declarations );

					if ( ! $rule ) {
						continue;
					}

					$rules[] = [
						'selector' => self::relative_selector( $rule['selector'] ),
						'breakpoint' => $breakpoint,
						'declarations' => $rule['declarations'],
						// A `min_` query stops below its breakpoint; atomic values cascade down to smaller ones.
						'wider_only' => (bool) preg_match( '/(^|-)min_/', (string) $query_hash ),
					];
				}
			}
		}

		return $rules;
	}

	/**
	 * Legacy writes horizontal offsets twice, `body:not(.rtl) X { left }` and `body.rtl X { right }`. Atomic styles
	 * flip by direction on their own, so the LTR rule becomes logical (`inset-inline-start`) and the RTL one is
	 * dropped.
	 *
	 * @return array{selector: string, declarations: array<string, string>}|null
	 */
	public static function resolve_direction( string $selector, array $declarations ): ?array {
		$selector = trim( $selector );

		if ( preg_match( '/^body\.rtl\s+/', $selector ) ) {
			return null;
		}

		if ( ! preg_match( '/^body:not\(\s*\.rtl\s*\)\s+/', $selector, $matches ) ) {
			return [
				'selector' => $selector,
				'declarations' => $declarations,
			];
		}

		$logical = [
			'left' => 'inset-inline-start',
			'right' => 'inset-inline-end',
		];

		$resolved = [];

		foreach ( $declarations as $property => $value ) {
			$resolved[ $logical[ $property ] ?? $property ] = $value;
		}

		return [
			'selector' => substr( $selector, strlen( $matches[0] ) ),
			'declarations' => $resolved,
		];
	}

	/**
	 * The stylesheet hashes a media query as `max_1024` or `min_2400`; `all` is the desktop (no query).
	 */
	public static function query_hash_to_breakpoint( string $query_hash ): ?string {
		if ( 'all' === $query_hash ) {
			return self::DESKTOP;
		}

		// A band, `max_tablet-min_tablet`: its upper end is the atomic breakpoint (`wider_only` marks the lower end).
		if ( false !== strpos( $query_hash, '-' ) ) {
			foreach ( explode( '-', $query_hash ) as $part ) {
				if ( 0 === strpos( $part, 'max_' ) ) {
					return self::query_hash_to_breakpoint( $part );
				}
			}

			return self::query_hash_to_breakpoint( explode( '-', $query_hash )[0] );
		}

		if ( ! preg_match( '/^(max|min)_([a-z0-9_]+)$/', $query_hash, $matches ) ) {
			return null;
		}

		// A `(desktop+)` control writes `min_desktop`: the desktop and anything wider.
		if ( 'min' === $matches[1] && self::DESKTOP === $matches[2] ) {
			return self::DESKTOP;
		}

		$active_breakpoints = Plugin::$instance->breakpoints->get_active_breakpoints();

		// Breakpoint controls hash by name (`max_mobile`), custom queries by width (`max_767`).
		if ( isset( $active_breakpoints[ $matches[2] ] ) ) {
			$breakpoint = $active_breakpoints[ $matches[2] ];

			// `min_tablet` is "wider than tablet": the next breakpoint up, or the desktop.
			if ( 'min' === $matches[1] && 'max' === $breakpoint->get_direction() ) {
				return self::next_breakpoint_up( $active_breakpoints, $matches[2] );
			}

			return $matches[2];
		}

		foreach ( $active_breakpoints as $name => $breakpoint ) {
			if ( (int) $breakpoint->get_value() === (int) $matches[2] && $breakpoint->get_direction() === $matches[1] ) {
				return $name;
			}

			// `(desktop+)` controls write `min_1025`: one pixel wider than a max breakpoint.
			if ( 'min' === $matches[1] && 'max' === $breakpoint->get_direction() && (int) $breakpoint->get_value() + 1 === (int) $matches[2] ) {
				return self::next_breakpoint_up( $active_breakpoints, $name );
			}
		}

		return null;
	}

	/**
	 * @param array<string, \Elementor\Core\Breakpoints\Breakpoint> $active_breakpoints Smallest first.
	 */
	private static function next_breakpoint_up( array $active_breakpoints, string $name ): string {
		$names = array_keys( $active_breakpoints );
		$next = $names[ array_search( $name, $names, true ) + 1 ] ?? null;

		return $next && 'max' === $active_breakpoints[ $next ]->get_direction() ? $next : self::DESKTOP;
	}

	/**
	 * Splits `a, b` selector lists, ignoring commas inside parentheses such as `:not( .x, .y )`.
	 *
	 * @return string[]
	 */
	public static function split_selector_list( string $selector ): array {
		$parts = [];
		$depth = 0;
		$current = '';

		foreach ( str_split( $selector ) as $char ) {
			if ( '(' === $char ) {
				++$depth;
			} elseif ( ')' === $char ) {
				--$depth;
			}

			if ( ',' === $char && 0 === $depth ) {
				$parts[] = trim( $current );
				$current = '';
				continue;
			}

			$current .= $char;
		}

		$parts[] = trim( $current );

		return array_values( array_filter( $parts, fn( $part ) => '' !== $part ) );
	}

	/**
	 * `.legacy-wrapper .elementor-heading-title` becomes ` .elementor-heading-title`, with spaces normalized, so
	 * mappers can match it literally. Selectors that do not start at the wrapper are returned unchanged.
	 */
	public static function relative_selector( string $selector ): string {
		$selector = preg_replace( '/\s+/', ' ', trim( $selector ) );
		$selector = preg_replace( '/\(\s+/', '(', $selector );
		$selector = preg_replace( '/\s+\)/', ')', $selector );

		if ( 0 !== strpos( $selector, self::WRAPPER ) ) {
			return $selector;
		}

		return substr( $selector, strlen( self::WRAPPER ) );
	}
}
