<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Sorts a legacy element's collected rules into buckets, one per atomic target (`root`, or `outer` / `inner` for
 * a boxed container), and writes each bucket back as the CSS text `Css_Variants_Builder` reads:
 * plain declarations, `@media(--tablet) { … }` blocks and `&:hover { … }` blocks.
 *
 * A selector or CSS variable without a route is not guessed at: it is dropped and reported.
 */
class Style_Router {
	const STATE_HOVER = 'hover';
	const STATE_SELECTED = 'selected';

	/**
	 * Background selectors Elementor adds for motion effects: the same values as the plain background, on a layer
	 * that only exists when motion effects are on.
	 */
	const MOTION_EFFECTS_LAYER = ' > .elementor-motion-effects-container > .elementor-motion-effects-layer';
	const NOT_MOTION_EFFECTS = ':not(.elementor-motion-effects-element-type-background)';

	/**
	 * @var array<string, array{target: string, state: ?string}|false> `false` ignores the selector without a report.
	 */
	private array $selector_routes;

	/**
	 * @var array<string, array{target: string, property: string, breakpoint?: string}|false> `false` drops the
	 *      variable without a report; `breakpoint` moves it to that breakpoint's variant.
	 */
	private array $variable_routes;

	/**
	 * @var array<string, array<string, array<string, array<string, string>>>> target → breakpoint → state → property → value
	 */
	private array $buckets = [];

	/**
	 * @var string[]
	 */
	private array $dropped = [];

	/**
	 * @var array<string, array<string, string>> target → property → the smallest breakpoint it applies from.
	 */
	private array $wider_only = [];

	public function __construct( array $selector_routes, array $variable_routes = [] ) {
		$this->selector_routes = $selector_routes;
		$this->variable_routes = $variable_routes;
	}

	/**
	 * Routes shared by every legacy widget: the wrapper itself and the Advanced tab's widget container.
	 */
	public static function common_widget_routes( string $target = 'root' ): array {
		$base = [
			'target' => $target,
			'state' => null,
		];
		$hover = [
			'target' => $target,
			'state' => self::STATE_HOVER,
		];

		return [
			'' => $base,
			'.elementor-element' => $base,
			' > .elementor-widget-container' => $base,
			' .elementor-widget-container' => $base,
			':not(.elementor-widget-image) .elementor-widget-container' => $base,
			':not(.elementor-widget-image)' => $base,
			'.elementor-widget-image img' => false,
			':hover' => $hover,
			':hover > .elementor-widget-container' => $hover,
			':hover .elementor-widget-container' => $hover,
			self::NOT_MOTION_EFFECTS . ' > .elementor-widget-container' => $base,
			self::NOT_MOTION_EFFECTS . ' .elementor-widget-container' => $base,
			self::NOT_MOTION_EFFECTS => $base,
			self::MOTION_EFFECTS_LAYER => false,
			' > .elementor-widget-container > .elementor-motion-effects-container > .elementor-motion-effects-layer' => false,
		];
	}

	/**
	 * Flex-item variables every legacy element writes on its wrapper (Advanced → Layout).
	 */
	public static function common_item_variables( string $target = 'root' ): array {
		return [
			'--container-widget-width' => [
				'target' => $target,
				'property' => 'width',
			],
			'--container-widget-height' => [
				'target' => $target,
				'property' => 'height',
			],
			'--container-widget-flex-grow' => [
				'target' => $target,
				'property' => 'flex-grow',
			],
			'--container-widget-align-self' => [
				'target' => $target,
				'property' => 'align-self',
			],
			'--flex-grow' => [
				'target' => $target,
				'property' => 'flex-grow',
			],
			'--flex-shrink' => [
				'target' => $target,
				'property' => 'flex-shrink',
			],
			'--flex-basis' => [
				'target' => $target,
				'property' => 'flex-basis',
			],
			'--align-self' => [
				'target' => $target,
				'property' => 'align-self',
			],
			'--order' => [
				'target' => $target,
				'property' => 'order',
			],
		] + self::transform_variables( $target );
	}

	const TRANSFORM_PREFIX = '__transform-';

	const TRANSFORM_PARTS = [ 'perspective', 'rotateZ', 'rotateX', 'rotateY', 'translate', 'translateX', 'translateY', 'scale', 'scaleX', 'scaleY', 'flipX', 'flipY', 'skewX', 'skewY', 'origin-x', 'origin-y', 'transition-duration' ];

	/**
	 * Legacy builds `transform` from one variable per function (`_transform.scss`); each is kept under an internal
	 * name until `compose_transforms()` writes the whole value.
	 */
	public static function transform_variables( string $target = 'root' ): array {
		$routes = [];

		foreach ( self::TRANSFORM_PARTS as $part ) {
			foreach ( [ '--e-transform-', '--e-con-transform-' ] as $prefix ) {
				$routes[ $prefix . $part ] = [
					'target' => $target,
					'property' => self::TRANSFORM_PREFIX . $part,
				];
			}
		}

		return $routes;
	}

	/**
	 * Writes `transform`, `transform-origin` and `transition` from the collected parts. Like the legacy variables,
	 * a hover or a smaller breakpoint keeps the parts it does not set itself.
	 */
	public function compose_transforms( string $target ): self {
		$buckets = $this->buckets[ $target ] ?? [];
		$parts_of = function ( array $declarations ): array {
			$parts = [];

			foreach ( $declarations as $property => $value ) {
				if ( 0 === strpos( $property, self::TRANSFORM_PREFIX ) ) {
					$parts[ substr( $property, strlen( self::TRANSFORM_PREFIX ) ) ] = $value;
				}
			}

			return $parts;
		};

		$inherited = [];
		$has_any = false;

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$inherited[ $breakpoint ] = array_merge( $inherited['previous'] ?? [], $parts_of( $buckets[ $breakpoint ][''] ?? [] ) );
			$inherited['previous'] = $inherited[ $breakpoint ];
		}

		foreach ( $buckets as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				$own = $parts_of( $declarations );

				foreach ( array_keys( $own ) as $part ) {
					unset( $this->buckets[ $target ][ $breakpoint ][ $state ][ self::TRANSFORM_PREFIX . $part ] );
				}

				if ( ! $own ) {
					continue;
				}

				$has_any = true;
				$parts = '' === $state ? $own + ( $inherited[ $breakpoint ] ?? [] ) : array_merge( $inherited[ $breakpoint ] ?? [], $own );
				$transform = self::transform_value( $parts );

				if ( $transform ) {
					$this->buckets[ $target ][ $breakpoint ][ $state ]['transform'] = $transform;
				}

				if ( isset( $own['origin-x'] ) || isset( $own['origin-y'] ) ) {
					$this->buckets[ $target ][ $breakpoint ][ $state ]['transform-origin'] = trim( ( $parts['origin-x'] ?? 'center' ) . ' ' . ( $parts['origin-y'] ?? 'center' ) );
				}

				if ( isset( $own['transition-duration'] ) ) {
					$this->buckets[ $target ][ $breakpoint ][ $state ]['transition'] = 'transform ' . $own['transition-duration'];
				}
			}
		}

		// Legacy animates transform changes in 400ms unless told otherwise.
		if ( $has_any && isset( $this->buckets[ $target ][ Legacy_Css_Collector::DESKTOP ][ self::STATE_HOVER ]['transform'] ) ) {
			$this->buckets[ $target ][ Legacy_Css_Collector::DESKTOP ]['']['transition'] ??= 'transform 400ms';
		}

		return $this;
	}

	/**
	 * The legacy function order, with the defaults left out.
	 *
	 * @param array<string, string> $parts
	 */
	public static function transform_value( array $parts ): string {
		$functions = [];
		$add = function ( string $name, ?string $value, string $identity ) use ( &$functions ): void {
			if ( null !== $value && '' !== trim( $value ) && trim( $value ) !== $identity ) {
				$functions[] = $name . '(' . trim( $value ) . ')';
			}
		};

		$add( 'perspective', $parts['perspective'] ?? null, '0' );
		$add( 'rotateZ', $parts['rotateZ'] ?? null, '0deg' );
		$add( 'rotateX', $parts['rotateX'] ?? null, '0deg' );
		$add( 'rotateY', $parts['rotateY'] ?? null, '0deg' );
		$add( 'translate', $parts['translate'] ?? null, '0' );
		$add( 'translateX', $parts['translateX'] ?? null, '0px' );
		$add( 'translateY', $parts['translateY'] ?? null, '0px' );

		foreach ( [ 'X', 'Y' ] as $axis ) {
			$scale = (float) ( $parts[ 'scale' . $axis ] ?? $parts['scale'] ?? 1 );
			$flip = (float) ( $parts[ 'flip' . $axis ] ?? 1 );
			$add( 'scale' . $axis, (string) ( $scale * $flip ), '1' );
		}

		$add( 'skewX', $parts['skewX'] ?? null, '0deg' );
		$add( 'skewY', $parts['skewY'] ?? null, '0deg' );

		return implode( ' ', $functions );
	}

	/**
	 * @param array<int, array{selector: string, breakpoint: ?string, declarations: array<string, string>}> $rules
	 */
	public function route( array $rules ): self {
		foreach ( $rules as $rule ) {
			$route = $this->selector_routes[ $rule['selector'] ] ?? $this->pattern_route( $rule['selector'] );

			if ( false === $route ) {
				continue;
			}

			if ( null === $route ) {
				$this->drop( $rule['selector'], array_keys( $rule['declarations'] ) );
				continue;
			}

			if ( null === $rule['breakpoint'] ) {
				$this->drop( $rule['selector'] . ' (unknown breakpoint)', array_keys( $rule['declarations'] ) );
				continue;
			}

			if ( null !== $route['state'] && Legacy_Css_Collector::DESKTOP !== $rule['breakpoint'] ) {
				$this->drop( $rule['selector'] . ' @' . $rule['breakpoint'], array_keys( $rule['declarations'] ) );
				continue;
			}

			foreach ( $rule['declarations'] as $property => $value ) {
				$this->add_declaration( $route, $rule['breakpoint'], (string) $property, (string) $value, $rule['selector'] );

				if ( ! empty( $rule['wider_only'] ) && false !== ( $this->variable_routes[ $property ] ?? null ) ) {
					$resolved = $this->variable_routes[ $property ] ?? null;
					$target = $resolved['target'] ?? $route['target'];
					$this->wider_only[ $target ][ $resolved['property'] ?? $property ] = $rule['breakpoint'];
				}
			}
		}

		return $this;
	}

	/**
	 * A route whose key starts with `~` is a regular expression (`~dropdown|sub-item`), for a family of selectors.
	 *
	 * @return array|false|null
	 */
	private function pattern_route( string $selector ) {
		foreach ( $this->selector_routes as $key => $route ) {
			if ( '~' === ( $key[0] ?? '' ) && preg_match( '/' . substr( $key, 1 ) . '/', $selector ) ) {
				return $route;
			}
		}

		return null;
	}

	/**
	 * Adds a declaration unless the bucket already has the property: values the legacy settings set win over the
	 * defaults a mapper adds after routing.
	 */
	public function add_default( string $target, string $property, string $value, string $breakpoint = Legacy_Css_Collector::DESKTOP ): self {
		if ( ! isset( $this->buckets[ $target ][ $breakpoint ][''][ $property ] ) ) {
			$this->buckets[ $target ][ $breakpoint ][''][ $property ] = $value;
		}

		return $this;
	}

	public function has( string $target, string $property, string $breakpoint = Legacy_Css_Collector::DESKTOP ): bool {
		return isset( $this->buckets[ $target ][ $breakpoint ][''][ $property ] );
	}

	public function get( string $target, string $property, string $breakpoint = Legacy_Css_Collector::DESKTOP ): ?string {
		return $this->buckets[ $target ][ $breakpoint ][''][ $property ] ?? null;
	}

	/**
	 * The value a breakpoint ends up with: its own, or the one it inherits from a wider breakpoint.
	 */
	public function cascaded( string $target, string $property, string $breakpoint = Legacy_Css_Collector::DESKTOP ): ?string {
		$order = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];
		$index = array_search( $breakpoint, $order, true );

		for ( $i = false === $index ? 0 : $index; $i >= 0; $i-- ) {
			$value = $this->get( $target, $property, $order[ $i ] );

			if ( null !== $value ) {
				return $value;
			}
		}

		return null;
	}

	/**
	 * A value legacy writes in a `min-width` query stops above the next smaller breakpoint, where the property goes
	 * back to its legacy default. Atomic values cascade down, so write that default there (unless it has its own).
	 *
	 * @param string                $target   The router target.
	 * @param array<string, string> $defaults property → the legacy value below the query.
	 */
	public function reset_below_wider_only( string $target, array $defaults ): self {
		$order = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];

		foreach ( $this->wider_only[ $target ] ?? [] as $property => $from ) {
			$index = array_search( $from, $order, true );

			// An extra breakpoint (widescreen, laptop, tablet_extra, mobile_extra) has no place in the atomic cascade.
			if ( false === $index ) {
				continue;
			}

			$below = $order[ $index + 1 ] ?? null;

			if ( $below && isset( $defaults[ $property ] ) ) {
				$this->add_default( $target, $property, $defaults[ $property ], $below );
			}
		}

		return $this;
	}

	/**
	 * @return array<string, array<string, array<string, string>>> breakpoint → state → property → value.
	 */
	public function get_target( string $target ): array {
		return $this->buckets[ $target ] ?? [];
	}

	public function set( string $target, string $property, string $value, string $breakpoint = Legacy_Css_Collector::DESKTOP, string $state = '' ): self {
		$this->buckets[ $target ][ $breakpoint ][ $state ][ $property ] = $value;

		return $this;
	}

	public function remove_target( string $target ): self {
		unset( $this->buckets[ $target ] );

		return $this;
	}

	/**
	 * `row-gap` / `column-gap` as the `gap` shorthand, the one the atomic Style panel edits. A side a breakpoint
	 * doesn't set keeps the value it inherits.
	 */
	public function gaps_to_shorthand( string $target, string $default_gap ): self {
		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			if ( null === $this->get( $target, 'row-gap', $breakpoint ) && null === $this->get( $target, 'column-gap', $breakpoint ) ) {
				continue;
			}

			$row = $this->cascaded( $target, 'row-gap', $breakpoint ) ?? $default_gap;
			$column = $this->cascaded( $target, 'column-gap', $breakpoint ) ?? $default_gap;

			$this->add_default( $target, 'gap', $row . ' ' . $column, $breakpoint );
		}

		$this->rewrite( $target, 'row-gap', fn() => [] );
		$this->rewrite( $target, 'column-gap', fn() => [] );

		return $this;
	}

	const BACKGROUND_LAYER_FIELDS = [ 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-attachment' ];

	/**
	 * Legacy writes only the background fields a breakpoint or a hover changes (`background-position: top` on
	 * mobile) and the image cascades down. An atomic background layer is one value per breakpoint, so a
	 * breakpoint or state that touches the layer gets the whole layer: the fields it doesn't set are filled from
	 * the cascade, and the image is written first, since the builder attaches the other fields to the image it
	 * has already read. Fields without any image (a background whose image was removed) paint nothing and are
	 * dropped.
	 */
	public function complete_background_layers( string $target ): self {
		foreach ( $this->buckets[ $target ] ?? [] as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				$layer = array_intersect_key( $declarations, array_flip( self::BACKGROUND_LAYER_FIELDS ) );

				if ( ! $layer ) {
					continue;
				}

				$image = $declarations['background-image'] ?? $this->cascaded( $target, 'background-image', $breakpoint );

				if ( null === $image ) {
					$this->buckets[ $target ][ $breakpoint ][ $state ] = array_diff_key( $declarations, $layer );
					continue;
				}

				$layer['background-image'] = $image;

				foreach ( self::BACKGROUND_LAYER_FIELDS as $field ) {
					if ( ! isset( $layer[ $field ] ) ) {
						$value = $this->cascaded( $target, $field, $breakpoint );

						if ( null !== $value ) {
							$layer[ $field ] = $value;
						}
					}
				}

				$ordered = [ 'background-image' => $layer['background-image'] ];

				foreach ( $layer as $field => $value ) {
					$ordered[ $field ] = $value;
				}

				$this->buckets[ $target ][ $breakpoint ][ $state ] = array_diff_key( $declarations, $layer ) + $ordered;
			}
		}

		return $this;
	}

	/**
	 * Copies every bucket of `$from` into `$to`, for one style shared by several nodes that each get their own.
	 */
	public function copy_target( string $from, string $to ): self {
		foreach ( $this->buckets[ $from ] ?? [] as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				foreach ( $declarations as $property => $value ) {
					$this->buckets[ $to ][ $breakpoint ][ $state ][ $property ] = $value;
				}
			}
		}

		return $this;
	}

	/**
	 * Moves every bucket of `$from` into `$to`, for a container that turns out to need only one element.
	 */
	public function merge_target( string $from, string $to ): self {
		foreach ( $this->buckets[ $from ] ?? [] as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				foreach ( $declarations as $property => $value ) {
					$this->buckets[ $to ][ $breakpoint ][ $state ][ $property ] = $value;
				}
			}
		}

		unset( $this->buckets[ $from ] );

		return $this;
	}

	/**
	 * Replaces one property in every breakpoint and state of a target. The callback gets the value and returns the
	 * declarations to put in its place (an empty array removes it).
	 *
	 * @param string   $target   The router target.
	 * @param string   $property The property to replace.
	 * @param callable $rewrite  Gets the value, returns the declarations (`array<string, string>`) to write.
	 */
	public function rewrite( string $target, string $property, callable $rewrite ): self {
		foreach ( $this->buckets[ $target ] ?? [] as $breakpoint => $states ) {
			foreach ( $states as $state => $declarations ) {
				if ( ! array_key_exists( $property, $declarations ) ) {
					continue;
				}

				$replacement = $rewrite( $declarations[ $property ] );
				unset( $declarations[ $property ] );

				$this->buckets[ $target ][ $breakpoint ][ $state ] = array_merge( $declarations, $replacement );
			}
		}

		return $this;
	}

	public function css( string $target ): string {
		$by_breakpoint = $this->buckets[ $target ] ?? [];
		$css = '';

		$desktop = $by_breakpoint[ Legacy_Css_Collector::DESKTOP ] ?? [];
		$css .= self::declarations( $desktop[''] ?? [] );

		foreach ( $desktop as $state => $declarations ) {
			if ( '' !== $state && ! empty( $declarations ) ) {
				$css .= ' &:' . $state . ' { ' . self::declarations( $declarations ) . ' }';
			}
		}

		foreach ( $by_breakpoint as $breakpoint => $states ) {
			if ( Legacy_Css_Collector::DESKTOP === $breakpoint || empty( $states[''] ) ) {
				continue;
			}

			$css .= ' @media(--' . $breakpoint . ') { ' . self::declarations( $states[''] ) . ' }';
		}

		return trim( $css );
	}

	/**
	 * @return string[] One line per dropped selector or variable, e.g. `.elementor-drop-cap: color, font-size`.
	 */
	public function get_dropped(): array {
		return $this->dropped;
	}

	/**
	 * Values the legacy stylesheet uses as its own defaults: `initial`, or a chain to another legacy variable
	 * (`var(--container-widget-flex-grow)`). They mean "no setting" and have nothing to convert to.
	 */
	private static function is_legacy_default( string $value ): bool {
		$value = trim( $value );

		return 'initial' === $value
			|| (bool) preg_match( '/^var\(\s*--(container-widget-|flex-|e-con-|widgets-spacing)/', $value )
			|| (bool) preg_match( '/var\(\s*--container-widget-flex-grow\s*\)/', $value );
	}

	/**
	 * Legacy values wrap the real value in the legacy stylesheet's variables, with the value as the fallback:
	 * `var(--container-widget-width, 60%)` is 60%, and `calc(var(--kit-widget-spacing, 0px) + 14px)` is 14px.
	 */
	public static function unwrap_legacy_variables( string $value ): string {
		$value = preg_replace( '/var\(\s*--(container-widget-[a-z-]+|kit-widget-spacing)\s*,\s*([^()]+?)\s*\)/', '$2', $value );

		return preg_replace_callback(
			'/calc\(\s*(-?[\d.]+)px\s*\+\s*(-?[\d.]+)px\s*\)/',
			fn( $matches ) => ( (float) $matches[1] + (float) $matches[2] ) . 'px',
			$value
		);
	}

	private function add_declaration( array $route, string $breakpoint, string $property, string $value, string $selector ): void {
		if ( self::is_legacy_default( $value ) ) {
			return;
		}

		// The legacy order control writes `-99999 /* order start hack */`.
		$value = trim( preg_replace( '#/\*.*?\*/#s', '', self::unwrap_legacy_variables( $value ) ) );

		$target = $route['target'];

		if ( 0 === strpos( $property, '--' ) ) {
			if ( ! array_key_exists( $property, $this->variable_routes ) ) {
				$this->drop( $selector, [ $property ] );
				return;
			}

			$variable_route = $this->variable_routes[ $property ];

			if ( false === $variable_route ) {
				return;
			}

			$target = $variable_route['target'];
			$property = $variable_route['property'];
			$breakpoint = $variable_route['breakpoint'] ?? $breakpoint;
		}

		if ( 'font-family' === $property ) {
			$value = self::first_font_family( $value );
		}

		$this->buckets[ $target ][ $breakpoint ][ $route['state'] ?? '' ][ $property ] = $value;
	}

	/**
	 * Legacy typography writes `"Sora", Sans-serif`; the atomic font-family prop is the family name, which is how
	 * Elementor knows which Google Font to load.
	 */
	public static function first_font_family( string $value ): string {
		$first = explode( ',', $value )[0];

		return trim( $first, " \t\"'" );
	}

	private function drop( string $selector, array $properties ): void {
		$label = '' === $selector ? '(wrapper)' : trim( $selector );
		$this->dropped[] = $label . ': ' . implode( ', ', $properties );
	}

	private static function declarations( array $declarations ): string {
		$parts = [];

		foreach ( self::expand_logical_pairs( $declarations ) as $property => $value ) {
			$parts[] = $property . ': ' . $value . ';';
		}

		return implode( ' ', $parts );
	}

	/**
	 * The builder reads `padding-inline-start` and the other single sides, but not the `padding-inline` /
	 * `margin-block` pairs (`start [end]`), so those are written out as their two sides.
	 *
	 * @param array<string, string> $declarations property → value.
	 * @return array<string, string>
	 */
	public static function expand_logical_pairs( array $declarations ): array {
		$expanded = [];

		foreach ( $declarations as $property => $value ) {
			if ( ! preg_match( '/^(padding|margin)-(inline|block)$/', $property ) ) {
				$expanded[ $property ] = $value;
				continue;
			}

			// Split on spaces outside parentheses, so `calc( 10px + 2% )` stays one value.
			preg_match_all( '/(?:[^\s(]+|\((?:[^()]|(?R))*\))+/', trim( $value ), $matches );
			$values = $matches[0];

			if ( empty( $values ) || count( $values ) > 2 ) {
				$expanded[ $property ] = $value;
				continue;
			}

			$expanded[ $property . '-start' ] = $values[0];
			$expanded[ $property . '-end' ] = $values[1] ?? $values[0];
		}

		return $expanded;
	}
}
