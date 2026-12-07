<?php

namespace Elementor\Modules\CompositeWidgets\Mcp\Preview;

use Elementor\Core\Base\Document;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Styles\Styles_Renderer;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Semantics\Semantic_Record_Extractor;
use Elementor\Modules\CompositeWidgets\Semantics\Semantics;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Renders one widget instance outside a page, as a self-contained HTML fragment and the CSS it needs:
 * the atomic style layers (base, widget, global classes, and the post's local styles for a saved copy)
 * plus the kit CSS (global variables, colors and fonts). Used by the MCP App preview.
 */
class Widget_Preview_Renderer {
	/**
	 * A new copy of a definition, with the given preset options and repeater item counts.
	 */
	public function create_instance( array $definition, array $presets = [], array $items = [] ): array {
		$instance = ( new Widget_Instance_Factory() )->create( $definition, $items );
		$active = Preset_Values::get_active( $definition, [ Preset_Values::VALUES_KEY => [ Preset_Values::PRESETS_KEY => $presets ] ] );

		if ( ! empty( $active ) ) {
			$instance[ Widget_Markers::WIDGET_KEY ][ Preset_Values::VALUES_KEY ][ Preset_Values::PRESETS_KEY ] = $active;
		}

		return $instance;
	}

	/**
	 * A saved copy on a page: the widget root with this element id.
	 */
	public function find_instance( int $post_id, string $element_id ): ?array {
		$document = Plugin::$instance->documents->get( $post_id );

		if ( ! $document instanceof Document ) {
			return null;
		}

		$elements = $document->get_elements_data();

		return $this->find_widget_root( is_array( $elements ) ? $elements : [], $element_id );
	}

	public function get_semantic_record( array $instance, array $definition ): ?array {
		$semantics = Semantics::compile( $definition );

		return null === $semantics ? null : Semantic_Record_Extractor::extract( $instance, $semantics );
	}

	/**
	 * @param array    $instance
	 * @param int|null $post_id The page a saved copy is on, for its local styles.
	 *
	 * @return array{html: string, css: string, wrapper_classes: string}
	 */
	public function render( array $instance, ?int $post_id = null ): array {
		$kit_id = (int) Plugin::$instance->kits_manager->get_active_id();

		return [
			'html' => $this->render_html( $instance ),
			'css' => $this->render_kit_css( $kit_id ) . "\n" . $this->render_atomic_css( $post_id ? [ $post_id ] : [] ),
			'wrapper_classes' => trim( 'elementor elementor-kit-' . $kit_id ),
		];
	}

	private function render_html( array $instance ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $instance );

		if ( ! $element ) {
			return '';
		}

		ob_start();
		$element->print_element();

		return (string) ob_get_clean();
	}

	/**
	 * Every atomic style layer the frontend would register for these posts, rendered in registration order.
	 */
	private function render_atomic_css( array $post_ids ): string {
		$collector = new Styles_Collector();

		do_action( 'elementor/atomic-widgets/styles/register', $collector, $post_ids );

		$renderer = Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() );
		$css = '';

		foreach ( $collector->get_style_getters() as $get_styles ) {
			$styles = $get_styles();

			if ( is_array( $styles ) && ! empty( $styles ) ) {
				$css .= $renderer->render( $styles ) . "\n";
			}
		}

		return $css;
	}

	private function render_kit_css( int $kit_id ): string {
		if ( $kit_id <= 0 ) {
			return '';
		}

		return (string) Post_CSS::create( $kit_id )->get_content();
	}

	private function find_widget_root( array $elements, string $element_id ): ?array {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( ( $element['id'] ?? null ) === $element_id ) {
				return isset( $element[ Widget_Markers::WIDGET_KEY ] ) ? $element : null;
			}

			$found = $this->find_widget_root( is_array( $element['elements'] ?? null ) ? $element['elements'] : [], $element_id );

			if ( null !== $found ) {
				return $found;
			}
		}

		return null;
	}
}
