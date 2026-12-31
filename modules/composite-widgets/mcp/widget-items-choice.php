<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Instance\Repeater_Item_Count;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `items` (`repeater id => item count`) on a widget root. At insertion it sets how many items each list starts with;
 * on a placed widget it only adds items, so a count never removes content.
 * A repeater's count also applies to the repeaters that follow it.
 */
class Widget_Items_Choice {
	const ITEMS_KEY = 'items';

	/**
	 * @param string   $config_id  Configuration-id (at insertion) or element id (on update).
	 * @param array    $config     Map holding an optional `items` entry.
	 * @param array    $definition
	 * @param string[] $errors
	 *
	 * @return array<string, int> Repeater id => item count, within each repeater's min and max.
	 */
	public static function get_counts( string $config_id, array $config, array $definition, array &$errors ): array {
		$items = $config[ self::ITEMS_KEY ] ?? [];

		if ( ! is_array( $items ) ) {
			/* translators: 1: configuration-id or element id, 2: items key */
			$errors[] = sprintf( __( '[%1$s] "%2$s" must map a repeater id to an item count, e.g. { "features": 3 }.', 'elementor' ), $config_id, self::ITEMS_KEY );
			return [];
		}

		$counts = [];

		foreach ( $items as $repeater_id => $count ) {
			$entry = Repeaters::find_entry( $definition, (string) $repeater_id );

			if ( ! $entry ) {
				/* translators: 1: configuration-id or element id, 2: repeater id */
				$errors[] = sprintf( __( '[%1$s] Unknown repeater "%2$s". Read the widget\'s repeaters from the elementor://composite-widgets resource.', 'elementor' ), $config_id, $repeater_id );
				continue;
			}

			if ( isset( $entry[ Repeaters::FOLLOWS_KEY ] ) ) {
				/* translators: 1: configuration-id or element id, 2: repeater id, 3: id of the repeater it follows */
				$errors[] = sprintf( __( '[%1$s] Repeater "%2$s" follows "%3$s": set items.%3$s, which sets both.', 'elementor' ), $config_id, $repeater_id, $entry[ Repeaters::FOLLOWS_KEY ] );
				continue;
			}

			if ( ! self::is_count_in_range( $count, $entry ) ) {
				$errors[] = self::get_range_error( $config_id, $entry );
				continue;
			}

			foreach ( Repeaters::get_group( $definition, $entry ) as $member ) {
				$counts[ $member[ Repeaters::REPEATER_KEY ] ] = $count;
			}
		}

		return $counts;
	}

	/**
	 * Adds the missing items of a placed widget after the last one in each list, like the editor's "Add".
	 * A follower that is longer than its leader keeps its items.
	 *
	 * @param array                        $root       The widget root element, unchanged when there are errors.
	 * @param string                       $element_id
	 * @param array                        $input      Map holding an optional `items` entry.
	 * @param array                        $definition
	 * @param string[]                     $errors
	 * @param Widget_Instance_Factory|null $factory
	 *
	 * @return array<array{repeater: string, element_id: string}> The added items.
	 */
	public static function add_missing( array &$root, string $element_id, array $input, array $definition, array &$errors, ?Widget_Instance_Factory $factory = null ): array {
		$counts = self::get_counts( $element_id, $input, $definition, $errors );
		$current_counts = [];

		foreach ( $counts as $repeater_id => $count ) {
			$entry = Repeaters::find_entry( $definition, (string) $repeater_id );
			$current_counts[ $repeater_id ] = count( Repeaters::get_items( $root, $entry ) );

			if ( isset( $entry[ Repeaters::FOLLOWS_KEY ] ) ) {
				$counts[ $repeater_id ] = max( $count, $current_counts[ $repeater_id ] );
				continue;
			}

			$error = self::get_placed_list_error( $root, $element_id, $entry, $count, $current_counts[ $repeater_id ] );

			if ( null !== $error ) {
				$errors[] = $error;
			}
		}

		if ( ! empty( $errors ) || empty( $counts ) ) {
			return [];
		}

		$factory = $factory ?? new Widget_Instance_Factory();
		$root = Repeater_Item_Count::apply( $root, $definition, $counts, [ $factory, 'create_item' ] );

		return self::get_added_items( $root, $definition, $current_counts );
	}

	private static function get_placed_list_error( array $root, string $element_id, array $entry, int $count, int $current_count ): ?string {
		if ( ! Repeaters::find_part( $root, $entry[ Repeaters::CONTAINER_KEY ] ) ) {
			/* translators: 1: element id, 2: repeater id, 3: container part name */
			return sprintf( __( '[%1$s] Repeater "%2$s" is hidden in this widget: its container part "%3$s" was removed, so items can\'t be added.', 'elementor' ), $element_id, $entry[ Repeaters::REPEATER_KEY ], $entry[ Repeaters::CONTAINER_KEY ] );
		}

		if ( $count < $current_count ) {
			/* translators: 1: element id, 2: repeater id, 3: requested item count, 4: current item count */
			return sprintf( __( '[%1$s] items.%2$s is %3$d, but the list has %4$d items. A count only adds items; to remove one, use action=delete on its element id.', 'elementor' ), $element_id, $entry[ Repeaters::REPEATER_KEY ], $count, $current_count );
		}

		return null;
	}

	/**
	 * @param array              $root
	 * @param array              $definition
	 * @param array<string, int> $previous_counts Repeater id => how many items its list had.
	 *
	 * @return array<array{repeater: string, element_id: string}>
	 */
	private static function get_added_items( array $root, array $definition, array $previous_counts ): array {
		$added_items = [];

		foreach ( $previous_counts as $repeater_id => $previous_count ) {
			$items = Repeaters::get_items( $root, Repeaters::find_entry( $definition, (string) $repeater_id ) );

			foreach ( array_slice( $items, $previous_count ) as $item ) {
				$added_items[] = [
					'repeater' => (string) $repeater_id,
					'element_id' => $item['id'],
				];
			}
		}

		return $added_items;
	}

	private static function is_count_in_range( $count, array $entry ): bool {
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		return is_int( $count ) && $count >= ( $entry[ Repeaters::MIN_KEY ] ?? 0 ) && ( null === $max || $count <= $max );
	}

	private static function get_range_error( string $config_id, array $entry ): string {
		$min = $entry[ Repeaters::MIN_KEY ] ?? 0;
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		return null === $max
			/* translators: 1: configuration-id or element id, 2: repeater id, 3: minimum item count */
			? sprintf( __( '[%1$s] items.%2$s must be a whole number of at least %3$d.', 'elementor' ), $config_id, $entry[ Repeaters::REPEATER_KEY ], $min )
			/* translators: 1: configuration-id or element id, 2: repeater id, 3: minimum item count, 4: maximum item count */
			: sprintf( __( '[%1$s] items.%2$s must be a whole number from %3$d to %4$d.', 'elementor' ), $config_id, $entry[ Repeaters::REPEATER_KEY ], $min, $max );
	}
}
