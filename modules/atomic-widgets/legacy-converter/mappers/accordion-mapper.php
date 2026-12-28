<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Accordion and Toggle → `e-accordion` › `e-accordion-item` › header (title › `e-paragraph`, icon › `e-svg`,
 * open icon › `e-svg`) + content (the rich text as atomic blocks).
 *
 * Accordion opens one item at a time, the first one open; Toggle lets several open and starts collapsed. Each
 * gets its own stylesheet defaults (borders, padding) from `widget-accordion.scss` / `widget-toggle.scss`.
 */
class Accordion_Mapper extends Widget_Mapper_Base {
	const ITEM = 'item';
	const HEADER = 'header';
	const TITLE = 'title';
	const ICON = 'icon';
	const ICON_ACTIVE = 'icon-active';
	const ICON_OPEN = 'icon-open';
	const CONTENT = 'content';

	const DEFAULT_BORDER = '#d5d8dc';

	private string $type;

	public function __construct( string $type = 'accordion' ) {
		$this->type = $type;
	}

	public function get_legacy_type(): string {
		return $this->type;
	}

	private function is_toggle(): bool {
		return 'toggle' === $this->type;
	}

	protected function get_selector_routes(): array {
		$prefix = $this->is_toggle() ? 'toggle' : 'accordion';

		return [
			' .elementor-' . $prefix . '-item' => self::base( self::ITEM ),
			' .elementor-' . $prefix . '-item:not(:last-child)' => false,
			' .elementor-tab-title' => self::base( self::HEADER ),
			' .elementor-tab-title.elementor-active' => self::selected( self::HEADER ),
			' .elementor-' . $prefix . '-title' => self::base( self::TITLE ),
			' .elementor-' . $prefix . '-icon' => self::base( self::ICON ),
			' .elementor-' . $prefix . '-icon i:before' => self::base( self::ICON ),
			' .elementor-' . $prefix . '-icon svg' => self::base( self::ICON ),
			' .elementor-tab-title.elementor-active a' => self::selected( self::HEADER ),
			' .elementor-tab-title.elementor-active .elementor-' . $prefix . '-icon i:before' => self::base( self::ICON_ACTIVE ),
			' .elementor-tab-title.elementor-active .elementor-' . $prefix . '-icon' => self::base( self::ICON_ACTIVE ),
			' .elementor-tab-title.elementor-active .elementor-' . $prefix . '-icon svg' => self::base( self::ICON_ACTIVE ),
			' .elementor-' . $prefix . '-icon.elementor-' . $prefix . '-icon-left' => self::base( self::ICON ),
			' .elementor-' . $prefix . '-icon.elementor-' . $prefix . '-icon-right' => self::base( self::ICON ),
			' .elementor-tab-content' => self::base( self::CONTENT ),
			' .elementor-tab-title a' => self::base( self::TITLE ),
			' .elementor-tab-title .elementor-' . $prefix . '-icon' => self::base( self::ICON ),
			' .elementor-tab-title .elementor-' . $prefix . '-icon i:before' => self::base( self::ICON ),
			' .elementor-tab-title .elementor-' . $prefix . '-icon svg' => self::base( self::ICON ),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$tabs = is_array( $settings['tabs'] ?? null ) ? $settings['tabs'] : [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router || empty( $tabs ) ) {
			return null;
		}

		$this->add_legacy_defaults( $router, $settings );

		$default_icon = $this->is_toggle()
			? [
				'value' => 'fas fa-caret-right',
				'library' => 'fa-solid',
			]
			: [
				'value' => 'fas fa-plus',
				'library' => 'fa-solid',
			];
		$default_open_icon = $this->is_toggle()
			? [
				'value' => 'fas fa-caret-up',
				'library' => 'fa-solid',
			]
			: [
				'value' => 'fas fa-minus',
				'library' => 'fa-solid',
			];

		$icon = array_key_exists( 'selected_icon', $settings ) ? Icon_Builder::svg_setting( $settings['selected_icon'] ) : Icon_Builder::svg_setting( $default_icon );
		$open_icon = array_key_exists( 'selected_active_icon', $settings ) ? Icon_Builder::svg_setting( $settings['selected_active_icon'] ) : Icon_Builder::svg_setting( $default_open_icon );
		$has_icon = null !== $icon;
		$different_open_icon = $has_icon && null !== $open_icon && $open_icon !== $icon;

		if ( $has_icon && 'left' === ( $settings['icon_align'] ?? 'left' ) ) {
			if ( $different_open_icon ) {
				$context->note( 'The icon moved to the end of the title' );
			} else {
				$router->set( self::ICON, 'order', '-1' );
			}
		}

		// The open item's title color is the header's selected state (`e--selected`, kept in sync with `open` by the
		// frontend): the title text inherits it, so its own color moves up to the header.
		$title_color = $router->get( self::TITLE, 'color' );

		if ( $title_color ) {
			$router->add_default( self::HEADER, 'color', $title_color );
		}

		$router->rewrite( self::TITLE, 'color', fn() => [] );
		$router->add_default( self::TITLE, 'color', 'inherit' );

		$router->rewrite( self::ICON, 'fill', fn( $value ) => [ 'color' => $value ] );
		$router->rewrite( self::ICON_ACTIVE, 'fill', fn( $value ) => [ 'color' => $value ] );

		// The atomic icon box is 200px wide by default; the legacy icon takes only its own width.
		$router->set( self::ICON, 'width', 'auto' );
		$router->set( self::ICON, 'height', 'auto' );

		// The open icon's styles: the icon's, with the active ones on top (built once: merging moves the source).
		if ( $different_open_icon ) {
			$router->copy_target( self::ICON, self::ICON_OPEN );
			$router->merge_target( self::ICON_ACTIVE, self::ICON_OPEN );
		}

		$icon_css = $router->css( self::ICON );
		$open_icon_css = $router->css( self::ICON_OPEN );
		$glyph_css = Icon_Builder::glyph_css( $icon );
		$open_glyph_css = Icon_Builder::glyph_css( $open_icon );

		$tag = (string) ( $settings['title_html_tag'] ?? 'div' );
		$items = [];

		foreach ( array_values( $tabs ) as $index => $tab ) {
			$header_children = [
				$context->make_node( 'e-accordion-item-title', [], '', [
					in_array( $tag, Heading_Mapper::TAGS, true ) && 'span' !== $tag
						? $context->make_node( 'e-heading', [
							'title' => (string) ( $tab['tab_title'] ?? '' ),
							'tag' => $tag,
						], $router->css( self::TITLE ) )
						: $context->make_node( 'e-paragraph', [
							'paragraph' => (string) ( $tab['tab_title'] ?? '' ),
							'tag' => 'p' === $tag ? 'p' : 'span',
						], $router->css( self::TITLE ) ),
				] ),
			];

			if ( $has_icon ) {
				$header_children[] = Conversion_Context::named( $context->make_node( 'e-accordion-item-icon', [], $icon_css, [
					$context->make_node( 'e-svg', [ 'svg' => $icon ], $glyph_css ),
				] ), 'Icon' );

				if ( $different_open_icon ) {
					$header_children[] = Conversion_Context::named( $context->make_node( 'e-accordion-item-icon-open', [], $open_icon_css, [
						$context->make_node( 'e-svg', [ 'svg' => $open_icon ], $open_glyph_css ),
					] ), 'Open icon' );
				}
			}

			$header = Conversion_Context::named( $context->make_node( 'e-accordion-item-header', [
				'show_icon' => $has_icon,
				'different_open_icon' => $different_open_icon,
			], $router->css( self::HEADER ), $header_children ), 'Header' );

			$content = Conversion_Context::named( $context->make_node(
				'e-accordion-item-content',
				[],
				$router->css( self::CONTENT ),
				Text_Editor_Mapper::html_to_nodes( (string) ( $tab['tab_content'] ?? '' ), $context )
			), 'Content' );

			// The accordion's item list in the panel shows this title, as for items added in the editor.
			$items[] = Conversion_Context::named(
				$context->make_node( 'e-accordion-item', [], $router->css( self::ITEM ), [ $header, $content ] ),
				(string) ( $tab['tab_title'] ?? '' ),
				sprintf( 'Accordion Item %d', $index + 1 )
			);
		}

		return [
			$context->make_node( 'e-accordion', [
				'default_state' => $this->is_toggle() ? 'all_collapsed' : 'first_expanded',
				'max_expanded' => $this->is_toggle() ? 'multiple' : 'one',
				'show_icon' => $has_icon,
				'different_open_icon' => $different_open_icon,
				'icon_rotation' => 0,
			], $router->css( self::ROOT ), $items, $node['id'] ?? null ),
		];
	}

	private function add_legacy_defaults( Style_Router $router, array $settings ): void {
		$router->add_default( self::ROOT, 'text-align', 'start' );
		$router->add_default( self::TITLE, 'font-weight', '700' );
		$router->add_default( self::TITLE, 'line-height', '1' );
		$router->add_default( self::TITLE, 'margin', '0px' );

		if ( $this->is_toggle() ) {
			$router->add_default( self::HEADER, 'padding', '15px' );
			$router->add_default( self::HEADER, 'padding', '12px', 'mobile' );
			$router->add_default( self::CONTENT, 'padding', '15px' );
			$router->add_default( self::CONTENT, 'padding', '12px 10px', 'mobile' );
			foreach ( [ self::HEADER, self::CONTENT ] as $target ) {
				self::border( $router, $target, 'none none solid none' );
			}

			$gap = $settings['space_between']['size'] ?? '';

			if ( '' !== $gap ) {
				$router->set( self::ROOT, 'gap', $gap . ( $settings['space_between']['unit'] ?? 'px' ) );
			}
		} else {
			$router->add_default( self::HEADER, 'padding', '15px 20px' );
			$router->add_default( self::HEADER, 'padding', '12px 15px', 'mobile' );
			$router->add_default( self::CONTENT, 'padding', '15px 20px' );
			$router->add_default( self::CONTENT, 'padding', '7px 15px', 'mobile' );
			self::border( $router, self::ITEM, 'solid' );
			self::border( $router, self::CONTENT, 'solid none none none' );
		}

		// The legacy header is a block with the title text; atomic's header spreads title and icon apart.
		$router->add_default( self::HEADER, 'justify-content', 'flex-start' );
		$router->add_default( self::HEADER, 'gap', '0.5em' );
	}

	/**
	 * The legacy stylesheet draws only some sides (the style); the controls set the width and color of all four.
	 * Only the drawn sides matter, so the per-side colors become the one color.
	 */
	private static function border( Style_Router $router, string $target, string $sides ): void {
		foreach ( [ 'border-block-end-color', 'border-block-start-color', 'border-bottom-color', 'border-top-color' ] as $side_color ) {
			$router->rewrite( $target, $side_color, fn( $value ) => [ 'border-color' => $value ] );
		}

		$drawn = array_map( fn( $side ) => 'solid' === $side, explode( ' ', $sides . str_repeat( ' ' . $sides, 3 ) ) );

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$own = $router->get( $target, 'border-width', $breakpoint );

			if ( null === $own && Legacy_Css_Collector::DESKTOP !== $breakpoint ) {
				continue;
			}

			$widths = preg_split( '/\s+/', trim( $own ?? '1px' ) );
			$widths = array_pad( $widths, 4, null );
			$widths = [ $widths[0], $widths[1] ?? $widths[0], $widths[2] ?? $widths[0], $widths[3] ?? $widths[1] ?? $widths[0] ];
			$value = [];

			foreach ( $widths as $i => $width ) {
				$value[] = $drawn[ $i ] ? $width : '0px';
			}

			$router->set( $target, 'border-width', implode( ' ', $value ), $breakpoint );
		}

		$router->set( $target, 'border-style', 'solid' );
		$router->add_default( $target, 'border-color', self::DEFAULT_BORDER );
	}
}
