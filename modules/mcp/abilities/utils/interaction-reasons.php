<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\Interactions\Validation;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interaction_Reasons {
	const SCHEMA_URI = 'elementor://interactions/schema';

	const CONFIG_FIELD_REQUIREMENTS = [
		'replay' => 'true or false',
		'easing' => 'a string',
		'relativeTo' => 'a string',
		'repeat' => 'one of "", "loop" or "times"',
		'times' => 'a number of at least 1',
		'start' => 'a percent between 0 and 100',
		'end' => 'a percent between 0 and 100',
	];

	/**
	 * @return string[]
	 */
	public static function invalid_config_messages( array $resolved, $item_index ): array {
		$config_value = $resolved['value']['animation']['value']['config']['value'] ?? null;

		if ( ! is_array( $config_value ) ) {
			return [];
		}

		return array_map(
			fn( string $field ) => sprintf(
				'Interaction at index %d was not saved: animation.config.%s must be %s. See %s.',
				$item_index,
				$field,
				self::CONFIG_FIELD_REQUIREMENTS[ $field ] ?? 'valid',
				self::SCHEMA_URI
			),
			( new Validation() )->find_invalid_config_fields( $config_value )
		);
	}

	public static function ignored_fields_message( array $plain_item, array $resolved, $item_index ): ?string {
		$ignored = array_map(
			fn( string $path ) => ltrim( $path, '.' ),
			Dropped_Plain_Keys_Finder::find( $plain_item, $resolved, '' )
		);

		if ( empty( $ignored ) ) {
			return null;
		}

		return sprintf(
			'Interaction at index %d: these fields were ignored because they are unknown or their value format is invalid: %s. See %s.',
			$item_index,
			implode( ', ', $ignored ),
			self::SCHEMA_URI
		);
	}
}
