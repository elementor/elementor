<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Social Icons → an `e-flexbox` row (or an `e-grid` of fixed columns) of `e-svg` icons, each linked.
 *
 * Every icon is a stacked icon box: `--icon-size` and `--icon-padding` on the wrapper, the network's brand color as
 * the background (from the widget's own stylesheet) unless the widget or the item sets one.
 */
class Social_Icons_Mapper extends Widget_Mapper_Base {
	const ICON = 'icon';
	const STYLESHEET = 'css/widget-social-icons.min.css';
	const DEFAULT_GAP = '5px';

	private static ?array $brand_colors = null;

	private array $item_ids = [];

	public function get_legacy_type(): string {
		return 'social-icons';
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$items = is_array( $settings['social_icon_list'] ?? null ) ? $settings['social_icon_list'] : [];
		$this->item_ids = array_filter( array_map( fn( $item ) => (string) ( $item['_id'] ?? '' ), $items ) );

		$router = $this->route_styles( $node, $context );

		if ( ! $router || empty( $items ) ) {
			return null;
		}

		$root_type = $this->lay_out( $router, $settings, $context );

		$icons = [];

		foreach ( array_values( $items ) as $index => $item ) {
			$svg = Icon_Builder::svg_setting( $item['social_icon'] ?? null );

			if ( null === $svg ) {
				continue;
			}

			// The output target is keyed by position: two items with the same (or no) `_id` must not share one.
			$id = (string) ( $item['_id'] ?? '' );
			$target = 'item-' . $index;

			$router->copy_target( self::ICON, $target );

			if ( '' !== $id ) {
				$router->merge_target( 'own-' . $id, $target );
			}

			if ( 'custom' === ( $item['item_icon_color'] ?? 'default' ) ) {
				if ( ! empty( $item['item_icon_primary_color'] ) ) {
					$router->set( $target, 'background-color', $item['item_icon_primary_color'] );
				}

				if ( ! empty( $item['item_icon_secondary_color'] ) ) {
					$router->set( $target, 'color', $item['item_icon_secondary_color'] );
				}
			}

			$brand = self::brand_color( $item['social_icon'] ?? [] );

			if ( $brand ) {
				$router->add_default( $target, 'background-color', $brand );
			}

			Icon_Builder::finalize( $router, $target, 'stacked', (string) ( $settings['shape'] ?? 'rounded' ), $context );

			$icons[] = Conversion_Context::named( $context->make_node( 'e-svg', [
				'svg' => $svg,
				'link' => self::link( $item['link'] ?? null ),
			], $router->css( $target ) ), self::network_name( $item['social_icon'] ?? [] ) );
		}

		if ( empty( $icons ) ) {
			return null;
		}

		return [
			$context->make_node( $root_type, [], $router->css( self::ROOT ), $icons, $node['id'] ?? null ),
		];
	}

	protected function get_variable_routes(): array {
		return parent::get_variable_routes() + [
			'--icon-size' => [
				'target' => self::ICON,
				'property' => 'font-size',
			],
			'--icon-padding' => [
				'target' => self::ICON,
				'property' => 'padding',
			],
			'--grid-column-gap' => [
				'target' => self::ROOT,
				'property' => 'column-gap',
			],
			'--grid-row-gap' => [
				'target' => self::ROOT,
				'property' => 'row-gap',
			],
			'--grid-template-columns' => [
				'target' => self::ROOT,
				'property' => '__columns',
			],
			'--justify-content' => false,
		];
	}

	protected function get_selector_routes(): array {
		$routes = [
			' .elementor-social-icon' => self::base( self::ICON ),
			' .elementor-social-icon i' => self::base( self::ICON ),
			' .elementor-social-icon svg' => self::base( self::ICON ),
			' .elementor-social-icon:hover' => self::hover( self::ICON ),
			' .elementor-social-icon:hover i' => self::hover( self::ICON ),
			' .elementor-social-icon:hover svg' => self::hover( self::ICON ),
			' .elementor-icon' => self::base( self::ICON ),
		];

		foreach ( $this->item_ids as $id ) {
			$item = ' .elementor-repeater-item-' . $id;

			$routes[ $item . '.elementor-social-icon' ] = self::base( 'own-' . $id );
			$routes[ $item . '.elementor-social-icon i' ] = self::base( 'own-' . $id );
			$routes[ $item . '.elementor-social-icon svg' ] = self::base( 'own-' . $id );
		}

		return $routes;
	}

	/**
	 * @return string The root element type: a flex row, or an `e-grid` when the legacy icons sit in a fixed
	 *                number of columns (`repeat(N, auto)`), as the legacy `inline-grid` did.
	 */
	private function lay_out( Style_Router $router, array $settings, Conversion_Context $context ): string {
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', 'row' );
		$router->set( self::ROOT, 'flex-wrap', 'wrap' );
		$router->add_default( self::ROOT, 'column-gap', self::DEFAULT_GAP );
		$router->add_default( self::ROOT, 'row-gap', self::DEFAULT_GAP );
		$router->gaps_to_shorthand( self::ROOT, self::DEFAULT_GAP );

		// `--icon-color`-less legacy `i` color is the icon color; `fill` is the same on an SVG.
		$router->rewrite( self::ICON, 'fill', fn( $value ) => [ 'color' => $value ] );

		// The legacy grid is `inline-grid` inside a block with text-align; in a flex row that is justify-content.
		$router->rewrite( self::ROOT, 'text-align', function ( $value ) {
			return [
				'justify-content' => [
					'center' => 'center',
					'right' => 'flex-end',
					'end' => 'flex-end',
				][ trim( $value ) ] ?? 'flex-start',
			];
		} );
		$router->add_default( self::ROOT, 'justify-content', 'center' );

		$root_type = 'e-flexbox';
		$columns = $router->get( self::ROOT, '__columns' );
		$router->rewrite( self::ROOT, '__columns', fn() => [] );

		if ( $columns && ! preg_match( '/repeat\(\s*0\s*,/', $columns ) ) {
			if ( Conversion_Context::has_type( 'e-grid' ) ) {
				$root_type = 'e-grid';
				$router->set( self::ROOT, 'display', 'grid' );
				$router->set( self::ROOT, 'grid-template-columns', $columns );
				$router->set( self::ROOT, 'grid-template-rows', 'auto' );
				$router->rewrite( self::ROOT, 'flex-direction', fn() => [] );
				$router->rewrite( self::ROOT, 'flex-wrap', fn() => [] );
			} else {
				$context->note( 'A fixed number of icon columns became a wrapping row' );
			}
		}

		$router->add_default( self::ICON, 'font-size', '25px' );
		$router->set( self::ICON, 'opacity', '0.9', Legacy_Css_Collector::DESKTOP, Style_Router::STATE_HOVER );

		return $root_type;
	}


	/**
	 * "fab fa-x-twitter" → "X Twitter": the panel's name for the icon.
	 */
	private static function network_name( $icon ): string {
		$value = is_array( $icon ) ? $icon['value'] ?? '' : $icon;

		// An uploaded SVG's value is an array (id, url): it has no network name.
		if ( ! is_string( $value ) || '' === trim( $value ) ) {
			return 'Icon';
		}

		$slug = preg_replace( '/^.*fa-/', '', trim( $value ) );

		return ucwords( str_replace( [ '-', '_' ], ' ', (string) $slug ) );
	}

	private static function brand_color( $icon ): ?string {
		$value = is_array( $icon ) && is_string( $icon['value'] ?? null ) ? $icon['value'] : '';

		if ( ! preg_match( '/fa-([a-z0-9-]+)\s*$/', $value, $m ) ) {
			return null;
		}

		return self::brand_colors()[ $m[1] ] ?? null;
	}

	/**
	 * Network → background color, from the legacy widget's stylesheet (`.elementor-social-icon-facebook`).
	 */
	private static function brand_colors(): array {
		if ( null !== self::$brand_colors ) {
			return self::$brand_colors;
		}

		self::$brand_colors = [];
		$path = ELEMENTOR_ASSETS_PATH . self::STYLESHEET;
		$css = is_readable( $path ) ? (string) file_get_contents( $path ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A local plugin file.

		preg_match_all( '/((?:\.elementor-social-icon-[a-z0-9-]+,?)+)\{background-color:([^;}]+)/', $css, $matches, PREG_SET_ORDER );

		foreach ( $matches as $match ) {
			preg_match_all( '/\.elementor-social-icon-([a-z0-9-]+)/', $match[1], $names );

			foreach ( $names[1] as $name ) {
				self::$brand_colors[ $name ] = trim( $match[2] );
			}
		}

		return self::$brand_colors;
	}
}
