<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Initial_States_Rules {
	const INITIAL_STATE_KEYS = [
		Widget_Definition::INITIAL_STATE_PART_KEY,
		Widget_Definition::INITIAL_STATE_STATE_KEY,
		Widget_Definition::INITIAL_STATE_SETTING_KEY,
	];

	public function validate( array $definition, array $setting_keys, Parse_Errors $errors ): void {
		if ( ! array_key_exists( Widget_Definition::INITIAL_STATES_KEY, $definition ) ) {
			return;
		}

		$path = Widget_Definition::INITIAL_STATES_KEY;
		$initial_states = $definition[ Widget_Definition::INITIAL_STATES_KEY ];

		if ( ! is_array( $initial_states ) ) {
			$errors->add( $path, Definition_Error_Codes::INITIAL_STATE_INVALID );
			return;
		}

		$item_parts = array_column( Repeaters::get_entries( $definition ), Repeaters::ITEM_KEY );
		$number_settings = $this->get_number_settings( $definition, $setting_keys );

		$used_states = [];

		foreach ( $initial_states as $index => $initial_state ) {
			$state_path = "{$path}.{$index}";

			if ( ! is_array( $initial_state ) ) {
				$errors->add( $state_path, Definition_Error_Codes::INITIAL_STATE_INVALID );
				continue;
			}

			Unknown_Keys::validate( $initial_state, self::INITIAL_STATE_KEYS, $state_path, $errors );

			if ( ! in_array( $initial_state[ Widget_Definition::INITIAL_STATE_PART_KEY ] ?? null, $item_parts, true ) ) {
				$errors->add( $state_path . '.' . Widget_Definition::INITIAL_STATE_PART_KEY, Definition_Error_Codes::INITIAL_STATE_INVALID );
			}

			if ( ! $this->is_class_state( $initial_state[ Widget_Definition::INITIAL_STATE_STATE_KEY ] ?? null ) ) {
				$errors->add( $state_path . '.' . Widget_Definition::INITIAL_STATE_STATE_KEY, Definition_Error_Codes::INITIAL_STATE_INVALID );
			}

			if ( ! in_array( $initial_state[ Widget_Definition::INITIAL_STATE_SETTING_KEY ] ?? null, $number_settings, true ) ) {
				$errors->add( $state_path . '.' . Widget_Definition::INITIAL_STATE_SETTING_KEY, Definition_Error_Codes::INITIAL_STATE_INVALID );
			}

			$used_state = [
				$initial_state[ Widget_Definition::INITIAL_STATE_PART_KEY ] ?? null,
				$initial_state[ Widget_Definition::INITIAL_STATE_STATE_KEY ] ?? null,
			];

			if ( in_array( $used_state, $used_states, true ) ) {
				$errors->add( $state_path, Definition_Error_Codes::INITIAL_STATE_INVALID );
			}

			$used_states[] = $used_state;
		}
	}

	private function is_class_state( $state ): bool {
		return is_string( $state ) && Style_States::is_class_state( $state );
	}

	/**
	 * @return string[]
	 */
	private function get_number_settings( array $definition, array $setting_keys ): array {
		$schema = $definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [];

		return array_filter( $setting_keys, fn ( string $key ) => $this->accepts_number( $schema[ $key ] ) );
	}

	private function accepts_number( $prop_type ): bool {
		return $prop_type instanceof Union_Prop_Type
			? null !== $prop_type->get_prop_type( Number_Prop_Type::get_key() )
			: $prop_type instanceof Number_Prop_Type;
	}
}
