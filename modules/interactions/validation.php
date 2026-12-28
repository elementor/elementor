<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Validators\Breakpoints_Value as BreakpointsValueValidator;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;
use Elementor\Modules\Interactions\Validators\Custom_Effect_Value;
use Elementor\Modules\Interactions\Validators\Event_Value;
use Elementor\Modules\Interactions\Validators\String_Value as StringValueValidator;
use Elementor\Modules\Interactions\Validators\Trigger_Value as TriggerValueValidator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Validation {
	const MAX_NUMBER_OF_INTERACTIONS = 10;

	private $elements_to_interactions_counter = [];

	private const VALID_TYPES = [ 'in', 'out' ];
	private const VALID_DIRECTIONS = [ '', 'left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right' ];
	private const VALID_REPEAT_MODES = [ '', 'loop', 'times' ];

	private array $stored_code_effect_items;

	private int $stripped_count = 0;

	public function __construct( array $stored_code_effect_items = [] ) {
		$this->stored_code_effect_items = $stored_code_effect_items;
	}

	/**
	 * Sent to the `editor-interactions` package as `code_effects_stripped` after a save (ED-26707).
	 */
	public function get_stripped_count(): int {
		return $this->stripped_count;
	}

	public function sanitize( $document ) {
		return $this->sanitize_document_data( $document );
	}

	public function validate() {
		foreach ( $this->elements_to_interactions_counter as $element_id => $number_of_interactions ) {
			if ( $number_of_interactions > self::MAX_NUMBER_OF_INTERACTIONS ) {
				throw new \Exception(
					sprintf(
						// translators: %1$s: element ID, %2$d: maximum number of interactions allowed.
						esc_html__( 'Element %1$s has more than %2$d interactions', 'elementor' ),
						esc_html( $element_id ),
						esc_html( self::MAX_NUMBER_OF_INTERACTIONS )
					)
				);
			}
		}

		return true;
	}

	private function sanitize_document_data( $data ) {
		if ( isset( $data['elements'] ) && is_array( $data['elements'] ) ) {
			$data['elements'] = $this->sanitize_elements_interactions( $data['elements'] );
		}

		return $data;
	}

	private function sanitize_elements_interactions( $elements ) {
		if ( ! is_array( $elements ) ) {
			return $elements;
		}

		foreach ( $elements as &$element ) {
			if ( isset( $element['interactions'] ) ) {
				$element['interactions'] = $this->sanitize_interactions( $element['interactions'], $element['id'] );
			}

			if ( isset( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = $this->sanitize_elements_interactions( $element['elements'] );
			}
		}

		return $elements;
	}

	private function increment_interactions_counter_for( $element_id ) {
		if ( ! array_key_exists( $element_id, $this->elements_to_interactions_counter ) ) {
			$this->elements_to_interactions_counter[ $element_id ] = 0;
		}

		++$this->elements_to_interactions_counter[ $element_id ];

		return $this;
	}

	private function sanitize_interactions( $interactions, $element_id ) {
		$sanitized = [
			'items' => [],
			'version' => 1,
		];

		$list_of_interactions = Interactions_Decoder::get_items( $interactions );

		foreach ( $list_of_interactions as $interaction ) {
			$interaction = $this->with_stored_code_effect( $interaction );

			if ( null !== $interaction && $this->is_valid_interaction_item( $interaction ) ) {
				$sanitized['items'][] = $interaction;
				$this->increment_interactions_counter_for( $element_id );
			}
		}

		if ( empty( $sanitized['items'] ) ) {
			return [];
		}

		return wp_json_encode( $sanitized );
	}

	public function is_valid_interaction_item( $item ) {
		if ( ! is_array( $item ) ) {
			return false;
		}

		// Validate PropType format: { $$type: 'interaction-item', value: { ... } }
		if ( ! isset( $item['$$type'] ) || 'interaction-item' !== $item['$$type'] ) {
			return false;
		}

		if ( ! isset( $item['value'] ) || ! is_array( $item['value'] ) ) {
			return false;
		}

		$value = $item['value'];

		// Validate required fields exist
		if ( isset( $value['interaction_id'] ) && ! $this->is_valid_string_prop( $value, 'interaction_id' ) ) {
			return false;
		}

		if ( ! $this->is_valid_trigger_prop( $value ) ) {
			return false;
		}

		if ( ! $this->is_valid_animation_prop( $value ) ) {
			return false;
		}

		if ( ! $this->is_valid_breakpoints_prop( $value ) ) {
			return false;
		}

		if ( ! TriggerValueValidator::is_valid_for_effect( $value ) ) {
			return false;
		}

		return Event_Value::is_valid( $value );
	}

	private function with_stored_code_effect( $item ) {
		$animation_value = $item['value']['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) ) {
			return $item;
		}

		if ( ! Code_Effect_Value::is_effect( $animation_value ) ) {
			unset( $item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] );

			return $item;
		}

		if ( Code_Effect_Authoring::is_active() ) {
			if ( ! Code_Effect_Code_Refs::has_unknown_ref( $item ) ) {
				return $item;
			}

			++$this->stripped_count;

			return null;
		}

		$incoming_code_effect = $animation_value[ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? [];
		$stored_item = $this->find_stored_code_effect_item( $item, $incoming_code_effect );

		if ( null === $stored_item ) {
			if ( $this->can_reuse_stored_code( $item ) ) {
				return $item;
			}

			++$this->stripped_count;

			return null;
		}

		$item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] = Code_Effect_Editable_Values::merge( $this->get_code_effect( $stored_item ), $incoming_code_effect );

		return $this->with_stored_event_fields( $item, $stored_item );
	}

	/**
	 * Code the site already stores was written by someone allowed to author it, so a user who may author code
	 * can bring it onto another page (an inserted template, a pasted element). New code is never accepted here.
	 */
	private function can_reuse_stored_code( array $item ): bool {
		return Code_Effect_Authoring::can_author() && Code_Effect_Code_Refs::has_only_stored_code( $item );
	}

	private function with_stored_event_fields( array $item, array $stored_item ): array {
		$animation = $item['value']['animation']['value'];
		$stored_animation = $stored_item['value']['animation']['value'] ?? [];

		unset( $animation[ Event_Value::FIRES_EVENT_KEY ] );

		if ( isset( $stored_animation[ Event_Value::FIRES_EVENT_KEY ] ) ) {
			$animation[ Event_Value::FIRES_EVENT_KEY ] = $stored_animation[ Event_Value::FIRES_EVENT_KEY ];
		}

		if ( $this->is_same_interaction( $item, $stored_item ) && null === Event_Value::get_listened_event( $item['value'] ) && isset( $stored_animation[ Event_Value::EVENT_KEY ] ) ) {
			$animation[ Event_Value::EVENT_KEY ] = $stored_animation[ Event_Value::EVENT_KEY ];
		}

		$item['value']['animation']['value'] = $animation;

		return $item;
	}

	private function is_same_interaction( array $item, array $stored_item ): bool {
		$interaction_id = $item['value']['interaction_id']['value'] ?? null;

		return is_string( $interaction_id ) && ( $stored_item['value']['interaction_id']['value'] ?? null ) === $interaction_id;
	}

	private function find_stored_code_effect_item( array $item, $incoming_code_effect ): ?array {
		$interaction_id = $item['value']['interaction_id']['value'] ?? null;

		if ( is_string( $interaction_id ) && isset( $this->stored_code_effect_items[ $interaction_id ] ) ) {
			return $this->stored_code_effect_items[ $interaction_id ];
		}

		$same_definition_items = array_filter( $this->stored_code_effect_items, fn( $stored_item ) => Code_Effect_Editable_Values::has_same_definition( $this->get_code_effect( $stored_item ), $incoming_code_effect ) );

		return $this->prefer_same_fired_event( $same_definition_items, Event_Value::get_fired_event( $item['value'] ) );
	}

	private function prefer_same_fired_event( array $stored_items, ?string $fired_event ): ?array {
		foreach ( $stored_items as $stored_item ) {
			if ( Event_Value::get_fired_event( $stored_item['value'] ?? [] ) === $fired_event ) {
				return $stored_item;
			}
		}

		return null;
	}

	private function get_code_effect( array $item ): array {
		return $item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? [];
	}

	private function is_valid_trigger_prop( $data ) {
		if ( ! array_key_exists( 'trigger', $data ) ) {
			return false;
		}

		return TriggerValueValidator::is_valid( $data['trigger'] );
	}

	private function is_valid_breakpoints_prop( $data ) {
		if ( array_key_exists( 'breakpoints', $data ) ) {
			return BreakpointsValueValidator::is_valid( $data['breakpoints'] );
		}

		return true;
	}

	private function is_valid_string_prop( $data, $key, $allowed_values = null ) {
		if ( ! isset( $data[ $key ] ) ) {
			return false;
		}

		return StringValueValidator::is_valid( $data[ $key ], $allowed_values );
	}

	private function is_valid_boolean_prop( $data, $key ) {
		if ( ! isset( $data[ $key ] ) || ! is_array( $data[ $key ] ) ) {
			return false;
		}

		$prop = $data[ $key ];

		if ( ! isset( $prop['$$type'] ) || 'boolean' !== $prop['$$type'] ) {
			return false;
		}

		if ( ! isset( $prop['value'] ) || ! is_bool( $prop['value'] ) ) {
			return false;
		}

		return true;
	}

	private function is_valid_number_prop( $data, $key ) {
		if ( ! isset( $data[ $key ] ) || ! is_array( $data[ $key ] ) ) {
			return false;
		}

		$prop = $data[ $key ];

		if ( ! isset( $prop['$$type'] ) || 'number' !== $prop['$$type'] ) {
			return false;
		}

		if ( ! isset( $prop['value'] ) || ! is_numeric( $prop['value'] ) ) {
			return false;
		}

		return true;
	}

	private function is_valid_number_prop_in_range( $data, $key, $min = null, $max = null ) {
		if ( ! $this->is_valid_number_prop( $data, $key ) ) {
			return false;
		}

		$value = (float) $data[ $key ]['value'];

		if ( null !== $min && $value < $min ) {
			return false;
		}

		if ( null !== $max && $value > $max ) {
			return false;
		}

		return true;
	}

	private function is_valid_config_prop( $data ) {
		if ( ! isset( $data['config'] ) || ! is_array( $data['config'] ) ) {
			return false;
		}

		$config_value = $data['config']['value'] ?? null;

		return ! is_array( $config_value ) || empty( $this->find_invalid_config_fields( $config_value ) );
	}

	/**
	 * @return string[] Names of the config fields that are present but have an invalid value.
	 */
	public function find_invalid_config_fields( array $config_value ): array {
		$checks = [
			'replay' => fn() => $this->is_valid_boolean_prop( $config_value, 'replay' ),
			'easing' => fn() => $this->is_valid_string_prop( $config_value, 'easing' ),
			'relativeTo' => fn() => $this->is_valid_string_prop( $config_value, 'relativeTo' ),
			'repeat' => fn() => $this->is_valid_string_prop( $config_value, 'repeat', self::VALID_REPEAT_MODES ),
			'times' => fn() => $this->is_valid_number_prop_in_range( $config_value, 'times', 1 ),
			'start' => fn() => $this->is_valid_size_prop_in_range( $config_value, 'start', 0, 100 ),
			'end' => fn() => $this->is_valid_size_prop_in_range( $config_value, 'end', 0, 100 ),
		];

		return array_keys( array_filter( $checks, fn( $check, $field ) => isset( $config_value[ $field ] ) && ! $check(), ARRAY_FILTER_USE_BOTH ) );
	}

	private function is_valid_animation_prop( $data ) {
		if ( ! isset( $data['animation'] ) || ! is_array( $data['animation'] ) ) {
			return false;
		}

		$animation = $data['animation'];

		if ( ! isset( $animation['$$type'] ) || 'animation-preset-props' !== $animation['$$type'] ) {
			return false;
		}

		if ( ! isset( $animation['value'] ) || ! is_array( $animation['value'] ) ) {
			return false;
		}

		$animation_value = $animation['value'];

		// Validate effect
		if ( ! $this->is_valid_string_prop( $animation_value, 'effect', Presets::effects_options() ) ) {
			return false;
		}

		// Validate type
		if ( ! $this->is_valid_string_prop( $animation_value, 'type', self::VALID_TYPES ) ) {
			return false;
		}

		if ( array_key_exists( 'direction', $animation_value ) && ! $this->is_valid_string_prop( $animation_value, 'direction', self::VALID_DIRECTIONS ) ) {
			return false;
		}

		// Validate timing_config
		if ( ! $this->is_valid_timing_config( $animation_value ) ) {
			return false;
		}

		if ( isset( $animation_value['config'] ) && ! $this->is_valid_config_prop( $animation_value ) ) {
			return false;
		}

		if ( ! Custom_Effect_Value::is_valid( $animation_value ) ) {
			return false;
		}

		if ( ! Code_Effect_Value::is_valid( $animation_value ) ) {
			return false;
		}

		return true;
	}

	private function is_valid_timing_config( $data ) {
		if ( ! isset( $data['timing_config'] ) || ! is_array( $data['timing_config'] ) ) {
			return false;
		}

		$timing = $data['timing_config'];

		if ( ! isset( $timing['$$type'] ) || 'timing-config' !== $timing['$$type'] ) {
			return false;
		}

		if ( ! isset( $timing['value'] ) || ! is_array( $timing['value'] ) ) {
			return false;
		}

		$timing_value = $timing['value'];

		// Validate duration (accepts both 'number' and 'size' formats)
		if ( ! $this->is_valid_timing_value( $timing_value, 'duration', 0 ) ) {
			return false;
		}

		// Validate delay (accepts both 'number' and 'size' formats)
		if ( ! $this->is_valid_timing_value( $timing_value, 'delay', 0 ) ) {
			return false;
		}

		return true;
	}

	/**
	 * Validate timing value that can be either 'number' or 'size' type.
	 * - number format: {$$type: 'number', value: 123}
	 * - size format: {$$type: 'size', value: {size: 123, unit: 'ms'}}
	 */
	private function is_valid_timing_value( $data, $key, $min = null, $max = null ) {
		if ( ! isset( $data[ $key ] ) || ! is_array( $data[ $key ] ) ) {
			return false;
		}

		$prop = $data[ $key ];

		if ( ! isset( $prop['$$type'] ) ) {
			return false;
		}

		// Accept 'number' format
		if ( 'number' === $prop['$$type'] ) {
			return $this->is_valid_number_prop_in_range( $data, $key, $min, $max );
		}

		// Accept 'size' format
		if ( 'size' === $prop['$$type'] ) {
			return $this->is_valid_size_prop_in_range( $data, $key, $min, $max );
		}

		return false;
	}

	/**
	 * Validate size prop: {$$type: 'size', value: {size: X, unit: 'ms'}}
	 */
	private function is_valid_size_prop_in_range( $data, $key, $min = null, $max = null ) {
		if ( ! isset( $data[ $key ] ) || ! is_array( $data[ $key ] ) ) {
			return false;
		}

		$prop = $data[ $key ];

		if ( ! isset( $prop['$$type'] ) || 'size' !== $prop['$$type'] ) {
			return false;
		}

		if ( ! isset( $prop['value'] ) || ! is_array( $prop['value'] ) ) {
			return false;
		}

		if ( ! isset( $prop['value']['size'] ) || ! is_numeric( $prop['value']['size'] ) ) {
			return false;
		}

		$value = (float) $prop['value']['size'];

		if ( null !== $min && $value < $min ) {
			return false;
		}

		if ( null !== $max && $value > $max ) {
			return false;
		}

		return true;
	}
}
