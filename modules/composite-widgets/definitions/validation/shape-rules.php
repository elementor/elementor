<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The full shape lives in schema/widget-definition.schema.json, which CI checks against the examples.
 * At runtime only the keys the registry and the editor rely on are checked here.
 */
class Shape_Rules {
	const SOURCES = [ Widget_Definition::SOURCE_CODE, Widget_Definition::SOURCE_SITE ];
	const DEFINITION_KEYS = [ 'id', 'version', 'source', 'title', 'description', 'icon', 'category', 'detachable', 'template', 'general', 'interactions', 'style', Widget_Definition::SETTINGS_KEY, Widget_Definition::INITIAL_STATES_KEY, Widget_Definition::EMPTY_STATES_KEY, Widget_Definition::EVENTS_KEY ];
	const OPTIONAL_STRING_KEYS = [ 'icon', 'category' ];
	const OPTIONAL_ARRAY_KEYS = [ 'interactions', 'style' ];
	const REPEATER_STRING_KEYS = [ Repeaters::REPEATER_KEY, Repeaters::CONTAINER_KEY, Repeaters::ITEM_KEY ];

	public function validate( array $definition, Parse_Errors $errors ): void {
		$id = $definition['id'] ?? null;
		$version = $definition['version'] ?? null;

		Unknown_Keys::validate( $definition, self::DEFINITION_KEYS, '', $errors );

		if ( ! is_string( $id ) || ! preg_match( Widget_Markers::WIDGET_ID_PATTERN, $id ) ) {
			$errors->add( 'id', Definition_Error_Codes::DEFINITION_INVALID );
		}

		if ( ! is_int( $version ) || $version < Widget_Markers::MIN_VERSION ) {
			$errors->add( 'version', Definition_Error_Codes::DEFINITION_INVALID );
		}

		if ( ! $this->is_non_empty_string( $definition['title'] ?? null ) ) {
			$errors->add( 'title', Definition_Error_Codes::DEFINITION_INVALID );
		}

		if ( ! in_array( $definition['source'] ?? null, self::SOURCES, true ) ) {
			$errors->add( 'source', Definition_Error_Codes::DEFINITION_INVALID );
		}

		if ( isset( $definition['description'] ) && ! is_string( $definition['description'] ) ) {
			$errors->add( 'description', Definition_Error_Codes::DEFINITION_INVALID );
		}

		foreach ( self::OPTIONAL_STRING_KEYS as $key ) {
			if ( isset( $definition[ $key ] ) && ! $this->is_non_empty_string( $definition[ $key ] ) ) {
				$errors->add( $key, Definition_Error_Codes::DEFINITION_INVALID );
			}
		}

		if ( ! is_array( $definition['template'] ?? null ) || ! $this->is_non_empty_string( $definition['template']['elType'] ?? null ) ) {
			$errors->add( 'template', Definition_Error_Codes::DEFINITION_INVALID );
		}

		if ( ! is_array( $definition['general'] ?? null ) ) {
			$errors->add( 'general', Definition_Error_Codes::DEFINITION_INVALID );
		} else {
			$this->validate_repeater_keys( $definition['general'], $errors );
		}

		foreach ( self::OPTIONAL_ARRAY_KEYS as $key ) {
			if ( isset( $definition[ $key ] ) && ! is_array( $definition[ $key ] ) ) {
				$errors->add( $key, Definition_Error_Codes::DEFINITION_INVALID );
			}
		}
	}

	private function validate_repeater_keys( array $general, Parse_Errors $errors ): void {
		foreach ( $general as $index => $entry ) {
			if ( ! Repeaters::is_entry( $entry ) ) {
				continue;
			}

			foreach ( self::REPEATER_STRING_KEYS as $key ) {
				if ( ! is_string( $entry[ $key ] ?? null ) ) {
					$errors->add( "general.{$index}.{$key}", Definition_Error_Codes::DEFINITION_INVALID );
				}
			}
		}
	}

	private function is_non_empty_string( $value ): bool {
		return is_string( $value ) && '' !== $value;
	}
}
