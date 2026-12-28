<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Button_Mapper extends Widget_Mapper_Base {
	/**
	 * `.elementor-button.elementor-size-*`: font size, padding, radius. Shared with the Pro widgets that render a
	 * legacy button (form, price table).
	 */
	const BUTTON_SIZES = [
		'xs' => [ '13px', '10px 20px', '2px' ],
		'sm' => [ '15px', '12px 24px', '3px' ],
		'md' => [ '16px', '15px 30px', '4px' ],
		'lg' => [ '18px', '20px 40px', '5px' ],
		'xl' => [ '20px', '25px 50px', '6px' ],
	];

	/** `.elementor-button` in the legacy stylesheet: the gray, the text, the icon gap. */
	const DEFAULT_BACKGROUND = '#69727D';
	const DEFAULT_COLOR = '#ffffff';
	const DEFAULT_ICON_GAP = '5px';

	public function get_legacy_type(): string {
		return 'button';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-button' => self::base(),
			' a.elementor-button' => self::base(),
			' .elementor-button:hover' => self::hover(),
			' .elementor-button:focus' => self::hover(),
			' a.elementor-button:hover' => self::hover(),
			' a.elementor-button:focus' => self::hover(),
			' .elementor-button:hover svg' => false,
			' .elementor-button:focus svg' => false,
			' .elementor-button svg' => false,
			' .elementor-button-content-wrapper' => false,
			' .elementor-button .elementor-button-content-wrapper' => false,
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$this->apply_alignment( $router, $settings );

		// `fill` colors the legacy icon; the atomic icon takes the text color.
		$router->rewrite( self::ROOT, 'fill', fn() => [] );

		if ( ! empty( $settings['selected_icon']['value'] ) ) {
			$svg = Icon_Builder::svg_setting( $settings['selected_icon'] );
			$definition = self::icon_button_definition();

			if ( $svg && $definition ) {
				return [ $this->make_icon_button( $node, $settings, $router, $svg, $definition, $context ) ];
			}

			$context->note( 'The button icon was left out' );
		}

		return [
			$context->make_node(
				'e-button',
				[
					'text' => (string) ( $settings['text'] ?? '' ),
					'link' => self::link( $settings['link'] ?? null ),
				],
				$router->css( self::ROOT ),
				[],
				$node['id'] ?? null
			),
		];
	}

	private static function icon_button_definition(): ?array {
		$registry = Composite_Widgets_Module::get_active_registry();

		return $registry ? $registry->get( Icon_Button::ID ) : null;
	}

	/**
	 * A button with an icon is the composite Icon button: a flexbox root with the label and the icon as its locked
	 * parts, and the icon side as its preset. The legacy stylesheet's look is written on the root, where the
	 * composite's own defaults differ (border, gray, transition).
	 */
	private function make_icon_button( array $node, array $settings, Style_Router $router, array $svg, array $definition, Conversion_Context $context ): array {
		[ $font_size, $padding, $radius ] = self::BUTTON_SIZES[ $settings['size'] ?? 'sm' ] ?? self::BUTTON_SIZES['sm'];
		$router->add_default( self::ROOT, 'font-size', $font_size );
		$router->add_default( self::ROOT, 'padding', $padding );
		$router->add_default( self::ROOT, 'border-radius', $radius );
		$router->add_default( self::ROOT, 'border-width', '0px' );
		$router->add_default( self::ROOT, 'background-color', self::DEFAULT_BACKGROUND );
		$router->add_default( self::ROOT, 'color', self::DEFAULT_COLOR );
		$router->add_default( self::ROOT, 'line-height', '1' );
		$router->add_default( self::ROOT, 'transition', 'all 0.3s' );

		$indent = $settings['icon_indent'] ?? null;
		$gap = is_array( $indent ) && '' !== ( $indent['size'] ?? '' ) ? $indent['size'] . ( $indent['unit'] ?? 'px' ) : self::DEFAULT_ICON_GAP;
		$router->add_default( self::ROOT, 'gap', $gap );

		$link = self::link( $settings['link'] ?? null );

		$label = self::part( $context->make_node( 'e-paragraph', [
			'paragraph' => (string) ( $settings['text'] ?? '' ),
			'tag' => 'span',
		] ), 'label' );
		$icon = self::part( $context->make_node( 'e-svg', [ 'svg' => $svg ] ), 'icon' );
		$icon_box = self::part( $context->make_node( 'e-flexbox', [], '', [ $icon ] ), 'icon_box' );

		$root = $context->make_node(
			'e-flexbox',
			$link ? [ 'link' => $link ] : [ 'tag' => 'button' ],
			$router->css( self::ROOT ),
			[ $label, $icon_box ],
			$node['id'] ?? null
		);
		$root[ Widget_Markers::PART_KEY ] = 'root';
		$root[ Widget_Markers::WIDGET_KEY ] = [
			'id' => $definition['id'],
			'version' => $definition['version'],
			Preset_Values::VALUES_KEY => [
				Preset_Values::PRESETS_KEY => [ 'icon_position' => 'right' === ( $settings['icon_align'] ?? 'left' ) ? 'right' : 'left' ],
			],
		];

		return $root;
	}

	private static function part( array $node, string $part ): array {
		$node[ Widget_Markers::PART_KEY ] = $part;
		$node[ Widget_Markers::LOCKED_KEY ] = true;

		return $node;
	}

	/**
	 * The legacy button aligns with a CSS class (`elementor-align-center`), not a style control, so it is not in
	 * the collected CSS; it's read from the settings instead.
	 */
	private function apply_alignment( Style_Router $router, array $settings ): void {
		$by_breakpoint = [
			Legacy_Css_Collector::DESKTOP => $settings['align'] ?? '',
			'tablet' => $settings['align_tablet'] ?? '',
			'mobile' => $settings['align_mobile'] ?? '',
		];

		// The legacy button sits at its own width at the start; an atomic flex child would stretch.
		if ( '' === $by_breakpoint[ Legacy_Css_Collector::DESKTOP ] ) {
			$by_breakpoint[ Legacy_Css_Collector::DESKTOP ] = 'left';
		}

		foreach ( $by_breakpoint as $breakpoint => $align ) {
			switch ( $align ) {
				case 'center':
					$router->add_default( self::ROOT, 'align-self', 'center', $breakpoint );
					break;
				case 'right':
				case 'end':
					$router->add_default( self::ROOT, 'align-self', 'flex-end', $breakpoint );
					break;
				case 'justify':
				case 'stretch':
					$router->add_default( self::ROOT, 'align-self', 'stretch', $breakpoint );
					break;
				case 'left':
				case 'start':
					$router->add_default( self::ROOT, 'align-self', 'flex-start', $breakpoint );
					break;
			}
		}
	}
}
