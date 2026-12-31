<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Repeater_Item_Edits;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Repeater_Item_Count;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `elementor/manage-elements` `action=add_item`: adds an item to a placed widget's repeater from the repeater's
 * prototype, like the editor's "Add", so an emptied list can be filled again.
 */
class Widget_Item_Insert {
	const ACTION = 'add_item';
	const REPEATER_KEY = 'repeater';

	/**
	 * @param array                             $root        The widget root in the document tree (mutated on success).
	 * @param string                            $element_id
	 * @param mixed                             $repeater_id
	 * @param Widgets_Definitions_Registry|null $registry
	 * @param Widget_Instance_Factory|null      $factory
	 *
	 * @return string|\WP_Error The new item's element id.
	 */
	public static function apply( array &$root, string $element_id, $repeater_id, ?Widgets_Definitions_Registry $registry, ?Widget_Instance_Factory $factory = null ) {
		$definition = self::resolve_definition( $root, $element_id, $registry );

		if ( is_wp_error( $definition ) ) {
			return $definition;
		}

		$entry = is_string( $repeater_id ) ? Repeaters::find_entry( $definition, $repeater_id ) : null;

		if ( ! $entry ) {
			return self::unknown_repeater_error( $definition );
		}

		if ( ! Repeaters::find_part( $root, $entry[ Repeaters::CONTAINER_KEY ] ) ) {
			return self::error( sprintf(
				/* translators: 1: repeater id, 2: container part name */
				__( 'Repeater "%1$s" is hidden in this widget: its container part "%2$s" was removed, so items can\'t be added.', 'elementor' ),
				$entry[ Repeaters::REPEATER_KEY ],
				$entry[ Repeaters::CONTAINER_KEY ]
			) );
		}

		$item_count = count( Repeaters::get_items( $root, $entry ) );
		$limit_error = Repeater_Item_Edits::get_add_error( $entry, $item_count );

		if ( $limit_error ) {
			return $limit_error;
		}

		$factory = $factory ?? new Widget_Instance_Factory();
		$new_item_id = '';

		$root = Repeater_Item_Count::apply(
			$root,
			$definition,
			[ $entry[ Repeaters::REPEATER_KEY ] => $item_count + 1 ],
			function ( array $prototype ) use ( $factory, &$new_item_id ) {
				$item = $factory->create_item( $prototype );
				$new_item_id = $item['id'];

				return $item;
			}
		);

		return $new_item_id;
	}

	/**
	 * @return array|\WP_Error
	 */
	private static function resolve_definition( array $root, string $element_id, ?Widgets_Definitions_Registry $registry ) {
		$marker = Widget_Markers::sanitize_widget( $root[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( empty( $marker ) ) {
			return self::error( sprintf(
				/* translators: %s: element ID */
				__( 'Element "%s" is not a composite widget root; send add_item on the root element (the one with "widget" in elementor/get-page-structure).', 'elementor' ),
				$element_id
			) );
		}

		$definition = $registry ? $registry->get( $marker['id'] ) : null;

		return $definition ?? self::error( sprintf(
			/* translators: %s: widget ID */
			__( 'Widget "%s" is not registered, so items cannot be added to it.', 'elementor' ),
			$marker['id']
		) );
	}

	private static function unknown_repeater_error( array $definition ): \WP_Error {
		$repeater_ids = array_column( Repeaters::get_entries( $definition ), Repeaters::REPEATER_KEY );

		if ( empty( $repeater_ids ) ) {
			return self::error( __( 'This widget has no repeaters, so items cannot be added to it.', 'elementor' ) );
		}

		return self::error( sprintf(
			/* translators: %s: comma-separated repeater ids */
			__( 'add_item needs "repeater", one of this widget\'s repeater ids: %s.', 'elementor' ),
			implode( ', ', $repeater_ids )
		) );
	}

	private static function error( string $message ): \WP_Error {
		return new \WP_Error( Widget_Instance_Expander::ERROR_CODE, $message, [ 'status' => \WP_Http::BAD_REQUEST ] );
	}
}
