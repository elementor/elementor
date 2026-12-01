<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget styles layer of a whole document, for readers that see one element at a time (MCP's page structure).
 * Copies whose definition isn't registered render no widget styles, so they're left out.
 */
class Document_Widget_Styles {
	private Widgets_Definitions_Registry $registry;

	public function __construct( Widgets_Definitions_Registry $registry ) {
		$this->registry = $registry;
	}

	/**
	 * @return array<string, array<string, string>> Widget root element id => its active preset options (preset id => option id).
	 */
	public function get_active_presets_by_root_id( array $elements ): array {
		$presets = [];

		$this->walk_widget_roots( $elements, function ( array $root, array $definition, array $widget_marker ) use ( &$presets ) {
			$presets[ $root['id'] ] = Preset_Values::get_active( $definition, $widget_marker );
		} );

		return $presets;
	}

	/**
	 * @return array<string, array<int, array>> Part element id => its layers, as `Widget_Styles_Resolver::resolve()` returns them.
	 */
	public function get_widget_styles_by_element_id( array $elements ): array {
		$styles = [];

		$this->walk_widget_roots( $elements, function ( array $root, array $definition, array $widget_marker ) use ( &$styles ) {
			$layers = Widget_Styles_Resolver::resolve( $definition, $widget_marker );

			Template_Parts::walk( $root, function ( array &$part_element, string $part ) use ( $layers, &$styles ) {
				$element_id = $part_element['id'] ?? null;

				if ( is_string( $element_id ) && ! empty( $layers[ $part ] ) ) {
					$styles[ $element_id ] = $layers[ $part ];
				}
			} );
		} );

		return $styles;
	}

	/**
	 * Slot content can hold other widget roots, so the walk goes on below every root.
	 *
	 * @param array    $elements
	 * @param callable $visit `callable(array $root, array $definition, array $widget_marker): void`.
	 */
	private function walk_widget_roots( array $elements, callable $visit ): void {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$widget_marker = Widget_Markers::sanitize_widget( $element[ Widget_Markers::WIDGET_KEY ] ?? null );
			$definition = empty( $widget_marker ) ? null : $this->registry->get( $widget_marker['id'] );

			if ( $definition && is_string( $element['id'] ?? null ) ) {
				$visit( $element, $definition, $widget_marker );
			}

			if ( is_array( $element['elements'] ?? null ) ) {
				$this->walk_widget_roots( $element['elements'], $visit );
			}
		}
	}
}
