<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A widget root renders before its parts, so its whole closed structure is indexed by element id on the root's
 * `before_render`, and each part adds its classes when it resolves its settings.
 */
class Widget_Render_Classes {
	/** @var callable(): array<string, array> Definitions by id. */
	private $get_definitions;

	/** @var array<string, string[]> Element id => class names. */
	private array $classes_by_element_id = [];

	/** @var array<string, string[]> Root element id => the element ids it indexed. */
	private array $indexed_ids_by_root_id = [];

	public function __construct( callable $get_definitions ) {
		$this->get_definitions = $get_definitions;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->index_root( $element ) );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->release_root( $element ) );
		add_filter( 'elementor/atomic-widgets/render/classes', fn ( $classes, $element ) => $this->add_classes( $classes, $element ), 10, 2 );
	}

	private function index_root( Element_Base $element ): void {
		$data = $element->get_data();
		$widget_marker = Widget_Markers::sanitize_widget( $data[ Widget_Markers::WIDGET_KEY ] ?? null );
		$definition = empty( $widget_marker ) ? null : ( ( $this->get_definitions )()[ $widget_marker['id'] ] ?? null );

		if ( ! $definition ) {
			return;
		}

		$part_classes = Part_Classes::get( $definition, $widget_marker );
		$indexed_ids = [];

		Template_Parts::walk( $data, function ( array &$part_element, string $part ) use ( $part_classes, &$indexed_ids ): void {
			$element_id = $part_element['id'] ?? null;

			if ( ! is_string( $element_id ) || empty( $part_classes[ $part ] ) ) {
				return;
			}

			$this->classes_by_element_id[ $element_id ] = $part_classes[ $part ];
			$indexed_ids[] = $element_id;
		} );

		$this->indexed_ids_by_root_id[ $element->get_id() ] = $indexed_ids;
	}

	private function release_root( Element_Base $element ): void {
		$root_id = $element->get_id();

		foreach ( $this->indexed_ids_by_root_id[ $root_id ] ?? [] as $element_id ) {
			unset( $this->classes_by_element_id[ $element_id ] );
		}

		unset( $this->indexed_ids_by_root_id[ $root_id ] );
	}

	private function add_classes( $classes, $element ) {
		if ( ! is_array( $classes ) || ! $element instanceof Element_Base ) {
			return $classes;
		}

		return array_merge( $this->classes_by_element_id[ $element->get_id() ] ?? [], $classes );
	}
}
