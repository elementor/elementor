<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Markers {
	const WIDGET_KEY = 'widget';
	const PART_KEY = 'part';
	const SLOT_KEY = 'slot';
	const VALUES_KEY = 'values';
	const CONFIG_KEY = 'config';
	const LOCKED_KEY = 'isLocked';
	const WIDGET_ID_PATTERN = '/^[a-z0-9-]+\/[a-z0-9-]+$/';
	const PART_PATTERN = '/^[a-z][a-z0-9_]*$/';
	const STRUCTURE_KEY_PATTERN = '/^(\$\$type|[A-Za-z][A-Za-z0-9_-]*)$/';
	const MIN_VERSION = 1;
	const MAX_VALUES_DEPTH = 3;
	const MAX_STRUCTURE_DEPTH = 8;
	const MAX_STRUCTURE_BYTES = 16384;

	public static function sanitize_widget( $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$id = $value['id'] ?? null;
		$version = $value['version'] ?? null;

		if ( ! is_string( $id ) || ! preg_match( self::WIDGET_ID_PATTERN, $id ) ) {
			return [];
		}

		$marker = [
			'id' => $id,
			'version' => is_int( $version ) && $version >= self::MIN_VERSION ? $version : self::MIN_VERSION,
		];

		$values = self::sanitize_values( $value[ self::VALUES_KEY ] ?? [], 1 );

		if ( ! empty( $values ) ) {
			$marker[ self::VALUES_KEY ] = $values;
		}

		return $marker + self::sanitize_unknown_keys( $value );
	}

	public static function sanitize_part( $value ): string {
		if ( ! is_string( $value ) || ! preg_match( self::PART_PATTERN, $value ) ) {
			return '';
		}

		return $value;
	}

	public static function sanitize_slot( $value ): bool {
		return true === $value;
	}

	private static function sanitize_unknown_keys( array $marker ): array {
		$known_keys = [ 'id', 'version', self::VALUES_KEY ];
		$sanitized = [];

		foreach ( array_diff_key( $marker, array_flip( $known_keys ) ) as $key => $value ) {
			if ( ! is_string( $key ) || ! preg_match( self::PART_PATTERN, $key ) ) {
				continue;
			}

			if ( ! self::is_structure_value( $value, 1 ) ) {
				continue;
			}

			$structure = self::sanitize_structure( $value, 1 );

			if ( [] === $structure || self::exceeds_structure_size( $structure ) ) {
				continue;
			}

			$sanitized[ $key ] = $structure;
		}

		return $sanitized;
	}

	private static function sanitize_structure( $value, int $depth ) {
		if ( is_string( $value ) ) {
			return sanitize_text_field( $value );
		}

		if ( ! is_array( $value ) ) {
			return $value;
		}

		$sanitized = [];

		foreach ( $value as $key => $item ) {
			if ( ! self::is_valid_structure_key( $key ) || ! self::is_structure_value( $item, $depth ) ) {
				continue;
			}

			$sanitized[ $key ] = self::sanitize_structure( $item, $depth + 1 );
		}

		return $sanitized;
	}

	private static function is_structure_value( $value, int $depth ): bool {
		if ( is_array( $value ) ) {
			return $depth < self::MAX_STRUCTURE_DEPTH;
		}

		return is_string( $value ) || self::is_scalar_or_null( $value );
	}

	private static function is_scalar_or_null( $value ): bool {
		return null === $value || is_bool( $value ) || is_int( $value ) || is_float( $value );
	}

	private static function is_valid_structure_key( $key ): bool {
		return is_int( $key ) || 1 === preg_match( self::STRUCTURE_KEY_PATTERN, $key );
	}

	private static function exceeds_structure_size( $structure ): bool {
		return strlen( (string) wp_json_encode( $structure ) ) > self::MAX_STRUCTURE_BYTES;
	}

	private static function sanitize_values( $values, int $depth ): array {
		if ( ! is_array( $values ) || $depth > self::MAX_VALUES_DEPTH ) {
			return [];
		}

		$sanitized = [];

		foreach ( $values as $key => $value ) {
			if ( ! self::is_valid_values_key( $key ) ) {
				continue;
			}

			$sanitized_value = self::sanitize_value( $value, $depth );

			if ( null !== $sanitized_value ) {
				$sanitized[ $key ] = $sanitized_value;
			}
		}

		return $sanitized;
	}

	private static function is_valid_values_key( $key ): bool {
		return is_int( $key ) || 1 === preg_match( self::PART_PATTERN, $key );
	}

	private static function sanitize_value( $value, int $depth ) {
		if ( is_bool( $value ) || is_int( $value ) || is_float( $value ) ) {
			return $value;
		}

		if ( is_string( $value ) ) {
			return sanitize_text_field( $value );
		}

		if ( is_array( $value ) && $depth < self::MAX_VALUES_DEPTH ) {
			return self::sanitize_values( $value, $depth + 1 );
		}

		return null;
	}
}
