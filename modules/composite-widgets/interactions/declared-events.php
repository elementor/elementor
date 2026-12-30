<?php

namespace Elementor\Modules\CompositeWidgets\Interactions;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\Interactions\Fired_Events;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Lets interactions on a placed copy listen to the events its handler fires. The editor's `getDeclaredEvents()`
 * follows the same rule: the closest widget with a handler owns the element, and an event reaches the part that
 * fires it, its ancestors and its descendants.
 */
class Declared_Events {
	/** @var callable(): Widgets_Definitions_Registry */
	private $get_registry;

	private Native_Widgets $native_widgets;

	public function __construct( callable $get_registry, Native_Widgets $native_widgets ) {
		$this->get_registry = $get_registry;
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_filter(
			Interactions_Applier::DECLARED_EVENTS_FILTER,
			fn ( array $events, string $element_id, array $document_tree ) => array_merge( $events, $this->get_reaching( $element_id, $document_tree ) ),
			10,
			3
		);
	}

	/**
	 * @return string[]
	 */
	public function get_reaching( string $element_id, array $document_tree ): array {
		$branch = $this->find_branch( $document_tree, $element_id );
		$root_index = $this->find_owner_index( $branch );

		if ( null === $root_index ) {
			return [];
		}

		$root = $branch[ $root_index ];
		$definition = ( $this->get_registry )()->get( $this->get_widget_id( $root ) );
		$related_ids = array_merge(
			array_column( array_slice( $branch, $root_index ), 'id' ),
			Fired_Events::element_ids( end( $branch ) )
		);
		$related_parts = $this->get_parts( $root, $related_ids );
		$reaching = array_filter(
			$definition[ Widget_Definition::EVENTS_KEY ] ?? [],
			fn ( array $event ) => in_array( $event[ Widget_Definition::EVENT_PART_KEY ], $related_parts, true )
		);

		return array_column( $reaching, Widget_Definition::EVENT_NAME_KEY );
	}

	/**
	 * @return array[] The elements from the top of the tree down to the element, or empty when it isn't there.
	 */
	private function find_branch( array $elements, string $element_id ): array {
		foreach ( array_filter( $elements, 'is_array' ) as $element ) {
			if ( ( $element['id'] ?? null ) === $element_id ) {
				return [ $element ];
			}

			$branch = $this->find_branch( is_array( $element['elements'] ?? null ) ? $element['elements'] : [], $element_id );

			if ( ! empty( $branch ) ) {
				return [ $element, ...$branch ];
			}
		}

		return [];
	}

	private function find_owner_index( array $branch ): ?int {
		$owners = array_filter( $branch, fn ( array $element ) => $this->native_widgets->has_frontend_handlers( $this->get_widget_id( $element ) ) );

		return array_key_last( $owners );
	}

	private function get_widget_id( array $element ): string {
		return Widget_Markers::sanitize_widget( $element[ Widget_Markers::WIDGET_KEY ] ?? null )['id'] ?? '';
	}

	/**
	 * @return string[] The names of the widget's parts among the elements.
	 */
	private function get_parts( array $root, array $element_ids ): array {
		$parts = [];

		Template_Parts::walk( $root, function ( array &$element, string $part ) use ( $element_ids, &$parts ) {
			if ( in_array( $element['id'] ?? null, $element_ids, true ) ) {
				$parts[] = $part;
			}
		} );

		return $parts;
	}
}
