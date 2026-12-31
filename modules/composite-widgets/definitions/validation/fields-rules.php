<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Fields_Rules {
	const ITEM_FIELDS_KEY = 'item_fields';
	const REPEATER_FIELD_LISTS = [ self::ITEM_FIELDS_KEY, 'list_fields' ];
	const REPEATER_PART_KEYS = [ Repeaters::CONTAINER_KEY, Repeaters::ITEM_KEY ];
	const SECTION_KEYS = [ 'section', 'fields' ];
	const GROUP_KEYS = [ 'label', 'removable', 'fields' ];
	const FIELD_KEYS = [ 'label', 'target', 'removable' ];
	const REPEATER_KEYS = [ 'repeater', 'label', 'item', 'container', 'item_label', 'item_fields', 'list_fields', 'prototype', 'follows', 'min', 'max' ];
	const ALLOWS_GROUPS = true;
	const ALLOWS_SETTINGS = true;
	const ALLOWS_SLOTS = true;
	const SETTING_TARGET_KEY = 'setting';
	const MIN_ITEMS_FLOOR = 0;
	const MAX_ITEMS_FLOOR = 1;

	private Parse_Errors $errors;
	private array $definition = [];

	/** @var array<string, array{path: string, schema: array, is_slot: bool, is_removed?: bool}> */
	private array $parts = [];

	/** @var array<string, true> Parts a field's show/hide button removes. */
	private array $removable_parts = [];
	private ?string $root_part = null;

	/** @var string[] */
	private array $setting_keys = [];

	/** @var array<string, true> */
	private array $repeater_ids = [];

	/** @var array<string, true> */
	private array $repeater_containers = [];

	/**
	 * @param array        $definition
	 * @param array        $parts
	 * @param Parse_Errors $errors
	 * @param string[]     $setting_keys The definition's widget settings, targets of `{ setting }` section fields.
	 */
	public function validate( array $definition, array $parts, Parse_Errors $errors, array $setting_keys = [] ): void {
		$this->errors = $errors;
		$this->definition = $definition;
		$this->parts = $parts;
		$this->setting_keys = $setting_keys;
		$this->root_part = $definition['template'][ Widget_Markers::PART_KEY ] ?? null;
		$this->repeater_ids = [];
		$this->repeater_containers = [];
		$this->removable_parts = [];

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

		$this->validate_removed_parts();
	}

	/**
	 * A part that new widgets start without needs a field that can add it.
	 */
	private function validate_removed_parts(): void {
		foreach ( $this->parts as $part => $info ) {
			if ( ! empty( $info['is_removed'] ) && ! isset( $this->removable_parts[ $part ] ) ) {
				$this->errors->add( "{$info['path']}." . Widget_Markers::REMOVED_KEY, Definition_Error_Codes::REMOVED_PART_INVALID );
			}
		}
	}

	private function validate_section( array $section, string $path ): void {
		Unknown_Keys::validate( $section, self::SECTION_KEYS, $path, $this->errors );

		if ( $this->is_empty_string( $section['section'] ?? null ) ) {
			$this->errors->add( "{$path}.section", Definition_Error_Codes::DEFINITION_INVALID );
		}

		$this->validate_fields( $section['fields'] ?? null, "{$path}.fields", self::ALLOWS_GROUPS );
	}

	/**
	 * Groups exist only at section level: a group's own fields, and a repeater's fields, are plain fields.
	 * Only section fields (grouped or not) may target a widget setting: repeater fields are read per item.
	 * A list field edits every item at once, so it can't target a slot, which is opened one at a time.
	 */
	private function validate_fields( $fields, string $path, bool $allows_groups, bool $allows_settings = self::ALLOWS_SETTINGS, bool $allows_slots = self::ALLOWS_SLOTS ): void {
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
				$this->validate_field( $field, $field_path, $allows_settings, $allows_slots );
				continue;
			}

			if ( ! $allows_groups ) {
				$this->errors->add( $field_path, Definition_Error_Codes::DEFINITION_INVALID );
				continue;
			}

			Unknown_Keys::validate( $field, self::GROUP_KEYS, $field_path, $this->errors );

			if ( $this->is_empty_string( $field['label'] ?? null ) ) {
				$this->errors->add( "{$field_path}.label", Definition_Error_Codes::DEFINITION_INVALID );
			}

			$this->validate_removable_reference( $field['removable'] ?? null, "{$field_path}.removable" );
			$this->validate_fields( $field['fields'], "{$field_path}.fields", ! self::ALLOWS_GROUPS );
		}
	}

	private function validate_field( array $field, string $path, bool $allows_settings, bool $allows_slots ): void {
		Unknown_Keys::validate( $field, self::FIELD_KEYS, $path, $this->errors );

		$target = $field['target'] ?? null;
		$removable = $field['removable'] ?? false;

		if ( $allows_settings && self::is_setting_target( $target ) ) {
			$this->validate_setting_target( $target, "{$path}.target" );

			if ( true === $removable ) {
				$this->errors->add( "{$path}.removable", Definition_Error_Codes::REMOVABLE_PART_INVALID );
			} elseif ( false !== $removable ) {
				$this->validate_removable_reference( $removable, "{$path}.removable" );
			}

			return;
		}

		$is_target_valid = $this->validate_field_target( $target, "{$path}.target", $allows_slots );

		if ( true === $removable && $is_target_valid ) {
			$this->validate_removable_part( $field['target']['part'], "{$path}.removable" );
		} elseif ( is_array( $removable ) ) {
			$this->validate_removable_reference( $removable, "{$path}.removable" );
		} elseif ( false !== $removable ) {
			$this->errors->add( "{$path}.removable", Definition_Error_Codes::REMOVABLE_PART_INVALID );
		}
	}

	private function validate_repeater( array $repeater, string $path ): void {
		Unknown_Keys::validate( $repeater, self::REPEATER_KEYS, $path, $this->errors );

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
				$this->validate_fields( $repeater[ $key ], "{$path}.{$key}", ! self::ALLOWS_GROUPS, ! self::ALLOWS_SETTINGS, self::ITEM_FIELDS_KEY === $key );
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
		$this->validate_follows( $repeater, $path );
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
	 * A follower pairs with its leader by position, so the lists start equal and only the leader has limits.
	 */
	private function validate_follows( array $repeater, string $path ): void {
		if ( ! array_key_exists( Repeaters::FOLLOWS_KEY, $repeater ) ) {
			return;
		}

		$leader_id = $repeater[ Repeaters::FOLLOWS_KEY ];
		$leader = is_string( $leader_id ) ? Repeaters::find_entry( $this->definition, $leader_id ) : null;

		if ( ! $leader || $leader_id === $repeater[ Repeaters::REPEATER_KEY ] || array_key_exists( Repeaters::FOLLOWS_KEY, $leader ) ) {
			$this->errors->add( "{$path}." . Repeaters::FOLLOWS_KEY, Definition_Error_Codes::REPEATER_FOLLOWS_INVALID );
			return;
		}

		foreach ( [ Repeaters::MIN_KEY, Repeaters::MAX_KEY ] as $limit_key ) {
			if ( array_key_exists( $limit_key, $repeater ) ) {
				$this->errors->add( "{$path}.{$limit_key}", Definition_Error_Codes::REPEATER_FOLLOWS_INVALID );
			}
		}

		$template = $this->definition['template'];

		if ( count( Repeaters::get_items( $template, $repeater ) ) !== count( Repeaters::get_items( $template, $leader ) ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REPEATER_FOLLOWS_INVALID );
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
	private function validate_field_target( $target, string $path, bool $allows_slots ): bool {
		if ( $allows_slots && self::is_slot_target( $target ) && ! empty( $this->parts[ $target['part'] ]['is_slot'] ) ) {
			return true;
		}

		if ( ! $this->validate_target( $target, $path ) ) {
			return false;
		}

		if ( $this->root_part === $target['part'] ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::TARGET_PART_IS_ROOT );
			return false;
		}

		return true;
	}

	public static function is_setting_target( $target ): bool {
		return is_array( $target ) && array_key_exists( self::SETTING_TARGET_KEY, $target );
	}

	/**
	 * A slot field opens the slot instead of editing one of its props, so its target has no `prop`.
	 */
	public static function is_slot_target( $target ): bool {
		return is_array( $target ) && is_string( $target['part'] ?? null ) && ! array_key_exists( 'prop', $target );
	}

	private function validate_setting_target( array $target, string $path ): void {
		Unknown_Keys::validate( $target, [ self::SETTING_TARGET_KEY ], $path, $this->errors );

		$setting = $target[ self::SETTING_TARGET_KEY ];

		if ( ! is_string( $setting ) || ! in_array( $setting, $this->setting_keys, true ) ) {
			$this->errors->add( "{$path}." . self::SETTING_TARGET_KEY, Definition_Error_Codes::TARGET_SETTING_NOT_FOUND );
		}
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

	private function is_empty_string( $value ): bool {
		return ! is_string( $value ) || '' === $value;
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
			return;
		}

		if ( $this->is_repeater_item_part( $part ) ) {
			$this->errors->add( $path, Definition_Error_Codes::REMOVABLE_PART_INVALID );
			return;
		}

		$this->removable_parts[ $part ] = true;
	}

	private function is_repeater_item_part( string $part ): bool {
		foreach ( Repeaters::get_entries( $this->definition ) as $entry ) {
			if ( ( $entry[ Repeaters::ITEM_KEY ] ?? null ) === $part ) {
				return true;
			}
		}

		return false;
	}
}
