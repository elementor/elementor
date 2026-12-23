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

	private Initial_States $initial_states;

	/** @var array<string, string[]> Element id => class names. */
	private array $classes_by_element_id = [];

	/** @var array<string, string[]> Root element id => the element ids it indexed. */
	private array $indexed_ids_by_root_id = [];

	public function __construct( callable $get_definitions, Initial_States $initial_states ) {
		$this->get_definitions = $get_definitions;
		$this->initial_states = $initial_states;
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
		$element_ids_by_part = $this->get_element_ids_by_part( $data );
		$state_classes = $this->initial_states->get_classes( $definition, $widget_marker, $element_ids_by_part );
		$indexed_ids = [];

		foreach ( $element_ids_by_part as $part => $element_ids ) {
			foreach ( $element_ids as $element_id ) {
				$classes = array_merge( $part_classes[ $part ] ?? [], $state_classes[ $element_id ] ?? [] );

				if ( empty( $classes ) ) {
					continue;
				}

				$this->classes_by_element_id[ $element_id ] = $classes;
				$indexed_ids[] = $element_id;
			}
		}

		$this->indexed_ids_by_root_id[ $element->get_id() ] = $indexed_ids;
	}

	/**
	 * @return array<string, string[]>
	 */
	private function get_element_ids_by_part( array $root ): array {
		$element_ids_by_part = [];

		Template_Parts::walk( $root, function ( array &$part_element, string $part ) use ( &$element_ids_by_part ) {
			if ( is_string( $part_element['id'] ?? null ) ) {
				$element_ids_by_part[ $part ][] = $part_element['id'];
			}
		} );

		return $element_ids_by_part;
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
