<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Server-side counterpart of the editor's `prepareWidgetTemplateForInsert`: both must produce the same instance.
 */
class Widget_Instance_Factory {
	const LOCKED_KEY = 'isLocked';

	private Document_Mutator $mutator;

	public function __construct( ?Document_Mutator $mutator = null ) {
		$this->mutator = $mutator ?? Document_Mutator::instance();
	}

	/**
	 * @param array              $definition
	 * @param array<string, int> $item_counts Repeater id => how many items its list starts with: the template's
	 *                                        items first, then copies of the repeater's prototype.
	 */
	public function create( array $definition, array $item_counts = [] ): array {
		$root = $this->mutator->regenerate_ids( $definition['template'] );

		foreach ( $item_counts as $repeater_id => $count ) {
			$this->resize_items( $root, $definition, (string) $repeater_id, $count );
		}

		$root[ Widget_Markers::WIDGET_KEY ] = $this->build_widget_marker( $definition );

		foreach ( array_keys( $root['elements'] ?? [] ) as $index ) {
			Template_Parts::walk( $root['elements'][ $index ], function ( array &$element ) {
				$element[ self::LOCKED_KEY ] = true;
			} );
		}

		return $root;
	}

	private function resize_items( array &$root, array $definition, string $repeater_id, int $count ): void {
		$entry = Repeaters::find_entry( $definition, $repeater_id );
		$prototype = $entry ? Repeaters::get_prototype( $definition, $entry ) : null;

		if ( ! $entry || ! $prototype ) {
			return;
		}

		Template_Parts::walk( $root, function ( array &$element, string $part ) use ( $entry, $prototype, $count ) {
			if ( $part === $entry[ Repeaters::CONTAINER_KEY ] ) {
				$element['elements'] = $this->resize_children( $element['elements'] ?? [], $entry[ Repeaters::ITEM_KEY ], $prototype, $count );
			}
		} );
	}

	private function resize_children( array $children, string $item_part, array $prototype, int $count ): array {
		$kept_children = [];
		$kept_items = 0;
		$insert_at = null;

		foreach ( $children as $child ) {
			$is_item = ( $child[ Widget_Markers::PART_KEY ] ?? null ) === $item_part;

			if ( $is_item && $kept_items >= $count ) {
				continue;
			}

			$kept_children[] = $child;

			if ( $is_item ) {
				++$kept_items;
				$insert_at = count( $kept_children );
			}
		}

		$new_items = [];

		for ( $index = $kept_items; $index < $count; $index++ ) {
			$new_items[] = $this->mutator->regenerate_ids( $prototype );
		}

		array_splice( $kept_children, $insert_at ?? count( $kept_children ), 0, $new_items );

		return $kept_children;
	}

	private function build_widget_marker( array $definition ): array {
		$marker = [
			'id' => $definition['id'],
			'version' => $definition['version'],
		];

		$presets = Preset_Values::get_defaults( $definition );

		if ( ! empty( $presets ) ) {
			$marker[ Preset_Values::VALUES_KEY ] = [ Preset_Values::PRESETS_KEY => $presets ];
		}

		return $marker;
	}
}
