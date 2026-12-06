<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Fields_Rules {
	const REPEATER_FIELD_LISTS = [ 'item_fields', 'list_fields' ];
	const REPEATER_PART_KEYS = [ Repeaters::CONTAINER_KEY, Repeaters::ITEM_KEY ];
	const SECTION_KEYS = [ 'section', 'fields' ];
	const GROUP_KEYS = [ 'label', 'removable', 'fields' ];
	const FIELD_KEYS = [ 'label', 'target', 'removable' ];
	const REPEATER_KEYS = [ 'repeater', 'label', 'item', 'container', 'item_label', 'item_fields', 'list_fields', 'prototype', 'min', 'max' ];
	const ALLOWS_GROUPS = true;
	const MIN_ITEMS_FLOOR = 0;
	const MAX_ITEMS_FLOOR = 1;

	private Parse_Errors $errors;
	private array $definition = [];

	/** @var array<string, array{path: string, schema: array}> */
	private array $parts = [];
	private ?string $root_part = null;

	/** @var array<string, true> */
	private array $repeater_ids = [];

	/** @var array<string, true> */
	private array $repeater_containers = [];

	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		$this->errors = $errors;
		$this->definition = $definition;
		$this->parts = $parts;
		$this->root_part = $definition['template'][ Widget_Markers::PART_KEY ] ?? null;
		$this->repeater_ids = [];
		$this->repeater_containers = [];

		foreach ( $definition['general'] as $index => $entry ) {
			$path = "general.{$index}";

			if ( ! is_array( $entry ) ) {
				$this->errors->add( $path, Definition_Error_Codes::DEFINITION_INVALID );
				continue;
			}

			if ( Repeaters::is_entry( $entry ) ) {
				$this->validate_repeater( $entry, $path );
				continue;
			}

			$this->validate_section( $entry, $path );
		}
	}

	private function validate_section( array $section, string $path ): void {
		Unknown_Keys::report( $section, self::SECTION_KEYS, $path, $this->errors );

		if ( ! $this->is_non_empty_string( $section['section'] ?? null ) ) {
			$this->errors->add( "{$path}.section", Definition_Error_Codes::DEFINITION_INVALID );
		}

		$this->validate_fields( $section['fields'] ?? null, "{$path}.fields", self::ALLOWS_GROUPS );
	}

	/**
	 * Groups exist only at section level: a group's own fields, and a repeater's fields, are plain fields.
	 */
	private function validate_fields( $fields, string $path, bool $allows_groups ): void {
		if ( ! is_array( $fields ) ) {
			$this->errors->add( $path, Definition_Error_Codes::DEFINITION_INVALID );
			return;
		}

		foreach ( $fields as $index => $field ) {
			$field_path = "{$path}.{$index}";

			if ( ! is_array( $field ) ) {
				$this->errors->add( $field_path, Definition_Error_Codes::DEFINITION_INVALID );
				continue;
			}

			if ( ! isset( $field['fields'] ) ) {
				$this->validate_field( $field, $field_path );
				continue;
			}

			if ( ! $allows_groups ) {
				$this->errors->add( $field_path, Definition_Error_Codes::DEFINITION_INVALID );
				continue;
			}

			Unknown_Keys::report( $field, self::GROUP_KEYS, $field_path, $this->errors );

			if ( ! $this->is_non_empty_string( $field['label'] ?? null ) ) {
				$this->errors->add( "{$field_path}.label", Definition_Error_Codes::DEFINITION_INVALID );
			}

			$this->validate_removable_reference( $field['removable'] ?? null, "{$field_path}.removable" );
			$this->validate_fields( $field['fields'], "{$field_path}.fields", ! self::ALLOWS_GROUPS );
		}
	}

	private function validate_field( array $field, string $path ): void {
		Unknown_Keys::report( $field, self::FIELD_KEYS, $path, $this->errors );

		$is_target_valid = $this->validate_field_target( $field['target'] ?? null, "{$path}.target" );
		$removable = $field['removable'] ?? false;

		if ( true === $removable && $is_target_valid ) {
			$this->validate_removable_part( $field['target']['part'], "{$path}.removable" );
		} elseif ( is_array( $removable ) ) {
			$this->validate_removable_reference( $removable, "{$path}.removable" );
		} elseif ( false !== $removable ) {
			$this->errors->add( "{$path}.removable", Definition_Error_Codes::REMOVABLE_PART_INVALID );
		}
	}

	private function validate_repeater( array $repeater, string $path ): void {
		Unknown_Keys::report( $repeater, self::REPEATER_KEYS, $path, $this->errors );

		$has_parts = true;

		foreach ( self::REPEATER_PART_KEYS as $key ) {
			if ( ! isset( $this->parts[ $repeater[ $key ] ] ) ) {
				$this->errors->add( "{$path}.{$key}", Definition_Error_Codes::TARGET_PART_NOT_FOUND );
				$has_parts = false;
			}
		}

		$this->validate_repeater_id( $repeater[ Repeaters::REPEATER_KEY ], "{$path}." . Repeaters::REPEATER_KEY );
		$this->validate_repeater_container( $repeater[ Repeaters::CONTAINER_KEY ], "{$path}." . Repeaters::CONTAINER_KEY );

		if ( isset( $repeater['item_label'] ) ) {
			$this->validate_target( $repeater['item_label'], "{$path}.item_label" );
		}

		foreach ( self::REPEATER_FIELD_LISTS as $key ) {
			if ( isset( $repeater[ $key ] ) ) {
				$this->validate_fields( $repeater[ $key ], "{$path}.{$key}", ! self::ALLOWS_GROUPS );
			}
		}

		if ( ! $has_parts ) {
			return;
		}

		if ( null === Repeaters::get_prototype( $this->definition, $repeater ) ) {
			$this->errors->add( "{$path}." . Repeaters::PROTOTYPE_KEY, Definition_Error_Codes::REPEATER_PROTOTYPE_INVALID );
			return;
		}

		$this->validate_repeater_items( $repeater, $path );
		$this->validate_targets_inside_item( $repeater, $path );
	}

	/**
	 * Repeater ids name the list in the editor and in MCP configuration ids.
	 */
	private function validate_repeater_id( string $id, string $path ): void {
		if ( ! preg_match( Widget_Markers::PART_PATTERN, $id ) ) {
			$this->errors->add( $path, Definition_Error_Codes::DEFINITION_INVALID );
			return;
		}

		if ( ! $this->is_first_use( $this->repeater_ids, $id ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REPEATER_DUPLICATE );
		}
	}

	/**
	 * A container holds one list.
	 */
	private function validate_repeater_container( string $container, string $path ): void {
		if ( ! $this->is_first_use( $this->repeater_containers, $container ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REPEATER_DUPLICATE );
		}
	}

	private function is_first_use( array &$seen, string $key ): bool {
		if ( isset( $seen[ $key ] ) ) {
			return false;
		}

		$seen[ $key ] = true;

		return true;
	}

	/**
	 * `min` and `max` bound the item count, starting with the template's own items.
	 */
	private function validate_repeater_items( array $repeater, string $path ): void {
		$min = $repeater[ Repeaters::MIN_KEY ] ?? self::MIN_ITEMS_FLOOR;
		$max = $repeater[ Repeaters::MAX_KEY ] ?? null;
		$is_min_valid = is_int( $min ) && $min >= self::MIN_ITEMS_FLOOR;
		$is_max_valid = null === $max || ( is_int( $max ) && $max >= self::MAX_ITEMS_FLOOR );

		if ( ! $is_min_valid ) {
			$this->errors->add( "{$path}." . Repeaters::MIN_KEY, Definition_Error_Codes::REPEATER_RANGE_INVALID );
		}

		if ( ! $is_max_valid || ( $is_min_valid && null !== $max && $min > $max ) ) {
			$this->errors->add( "{$path}." . Repeaters::MAX_KEY, Definition_Error_Codes::REPEATER_RANGE_INVALID );
			return;
		}

		$count = count( Repeaters::get_items( $this->definition['template'], $repeater ) );

		if ( $is_min_valid && ( $count < $min || ( null !== $max && $count > $max ) ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REPEATER_RANGE_INVALID );
		}
	}

	/**
	 * Item fields and list fields are read on each item, so their parts are the item or inside it.
	 */
	private function validate_targets_inside_item( array $repeater, string $path ): void {
		$item_parts = array_flip( Repeaters::get_item_part_names( $this->definition, $repeater ) );

		foreach ( $this->get_item_targets( $repeater, $path ) as $target_path => $target ) {
			$part = is_array( $target ) ? ( $target['part'] ?? null ) : null;

			if ( is_string( $part ) && isset( $this->parts[ $part ] ) && ! isset( $item_parts[ $part ] ) ) {
				$this->errors->add( "{$target_path}.part", Definition_Error_Codes::REPEATER_FIELD_OUTSIDE_ITEM );
			}
		}
	}

	/**
	 * @return array<string, mixed> Target path => target, for the item label and every item and list field.
	 */
	private function get_item_targets( array $repeater, string $path ): array {
		$targets = [];

		if ( isset( $repeater['item_label'] ) ) {
			$targets[ "{$path}.item_label" ] = $repeater['item_label'];
		}

		foreach ( self::REPEATER_FIELD_LISTS as $key ) {
			$fields = is_array( $repeater[ $key ] ?? null ) ? $repeater[ $key ] : [];

			foreach ( $fields as $index => $field ) {
				$targets[ "{$path}.{$key}.{$index}.target" ] = is_array( $field ) ? ( $field['target'] ?? null ) : null;
			}
		}

		return $targets;
	}

	/**
	 * The widget General always shows the root's own settings, so a field on the root would duplicate one of them.
	 */
	private function validate_field_target( $target, string $path ): bool {
		if ( ! $this->validate_target( $target, $path ) ) {
			return false;
		}

		if ( $this->root_part === $target['part'] ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::TARGET_PART_IS_ROOT );
			return false;
		}

		return true;
	}

	private function validate_target( $target, string $path ): bool {
		$part = is_array( $target ) ? ( $target['part'] ?? null ) : null;
		$prop = is_array( $target ) ? ( $target['prop'] ?? null ) : null;

		if ( ! is_string( $part ) || ! isset( $this->parts[ $part ] ) ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::TARGET_PART_NOT_FOUND );
			return false;
		}

		if ( ! is_string( $prop ) || ! array_key_exists( $prop, $this->parts[ $part ]['schema'] ) ) {
			$this->errors->add( "{$path}.prop", Definition_Error_Codes::TARGET_PROP_NOT_FOUND );
			return false;
		}

		return true;
	}

	private function is_non_empty_string( $value ): bool {
		return is_string( $value ) && '' !== $value;
	}

	private function validate_removable_reference( $removable, string $path ): void {
		if ( null === $removable ) {
			return;
		}

		$part = is_array( $removable ) ? ( $removable['part'] ?? null ) : null;

		if ( ! is_string( $part ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REMOVABLE_PART_INVALID );
			return;
		}

		$this->validate_removable_part( $part, $path );
	}

	private function validate_removable_part( string $part, string $path ): void {
		if ( ! isset( $this->parts[ $part ] ) || $this->root_part === $part ) {
			$this->errors->add( $path, Definition_Error_Codes::REMOVABLE_PART_INVALID );
		}
	}
}
