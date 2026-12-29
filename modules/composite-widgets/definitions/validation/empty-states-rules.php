<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Empty_States_Rules {
	const EMPTY_STATE_KEYS = [
		Widget_Definition::EMPTY_STATE_PART_KEY,
		Widget_Definition::EMPTY_STATE_PROP_KEY,
	];

	/**
	 * @param array                               $definition
	 * @param array<string, array{schema: array}> $parts      Part name => its element's props schema, from the template rules.
	 * @param Parse_Errors                        $errors
	 */
	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		if ( ! array_key_exists( Widget_Definition::EMPTY_STATES_KEY, $definition ) ) {
			return;
		}

		$path = Widget_Definition::EMPTY_STATES_KEY;
		$empty_states = $definition[ Widget_Definition::EMPTY_STATES_KEY ];

		if ( ! is_array( $empty_states ) || ! array_is_list( $empty_states ) ) {
			$errors->add( $path, Definition_Error_Codes::EMPTY_STATE_INVALID );
			return;
		}

		$used_parts = [];

		foreach ( $empty_states as $index => $empty_state ) {
			$state_path = "{$path}.{$index}";

			if ( ! is_array( $empty_state ) ) {
				$errors->add( $state_path, Definition_Error_Codes::EMPTY_STATE_INVALID );
				continue;
			}

			Unknown_Keys::validate( $empty_state, self::EMPTY_STATE_KEYS, $state_path, $errors );

			$part = $empty_state[ Widget_Definition::EMPTY_STATE_PART_KEY ] ?? null;
			$prop = $empty_state[ Widget_Definition::EMPTY_STATE_PROP_KEY ] ?? null;

			if ( ! is_string( $part ) || ! isset( $parts[ $part ] ) ) {
				$errors->add( $state_path . '.' . Widget_Definition::EMPTY_STATE_PART_KEY, Definition_Error_Codes::EMPTY_STATE_INVALID );
				continue;
			}

			if ( ! is_string( $prop ) || ! isset( $parts[ $part ]['schema'][ $prop ] ) ) {
				$errors->add( $state_path . '.' . Widget_Definition::EMPTY_STATE_PROP_KEY, Definition_Error_Codes::EMPTY_STATE_INVALID );
				continue;
			}

			if ( in_array( $part, $used_parts, true ) ) {
				$errors->add( $state_path, Definition_Error_Codes::EMPTY_STATE_INVALID );
			}

			$used_parts[] = $part;
		}
	}
}
