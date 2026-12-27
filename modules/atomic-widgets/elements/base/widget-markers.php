<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Markers {
	const WIDGET_KEY = 'widget';
	const PART_KEY = 'part';
	const SLOT_KEY = 'slot';
	/**
	 * Template only: the part is left out of new widgets until its field adds it. Never on an instance.
	 */
	const REMOVED_KEY = 'removed';
	const VALUES_KEY = 'values';
	const CONFIG_KEY = 'config';
	const LOCKED_KEY = 'isLocked';
	const KNOWN_WIDGET_KEYS = [ 'id', 'version', self::VALUES_KEY ];
	const WIDGET_ID_PATTERN = '/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/';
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

		if ( ! is_string( $id ) || ! preg_match( self::WIDGET_ID_PATTERN, $id ) ) {
			return [];
		}

		return array_merge( self::sanitize_known_keys( $id, $value ), self::sanitize_unknown_keys( $value ) );
	}

	public static function get_unknown_keys_over_limits( $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$keys = [];

		foreach ( self::get_unknown_keys( $value ) as $key => $key_value ) {
			if ( self::exceeds_structure_depth( $key_value ) || self::exceeds_structure_size( $key_value ) ) {
				$keys[] = $key;
			}
		}

		return $keys;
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

	private static function sanitize_known_keys( string $id, array $marker ): array {
		$known = [
			'id' => $id,
			'version' => self::sanitize_version( $marker['version'] ?? null ),
		];

		$values = self::sanitize_tree( $marker[ self::VALUES_KEY ] ?? [], self::PART_PATTERN, self::MAX_VALUES_DEPTH );

		if ( ! empty( $values ) ) {
			$known[ self::VALUES_KEY ] = $values;
		}

		return $known;
	}

	private static function sanitize_version( $version ): int {
		return is_int( $version ) && $version >= self::MIN_VERSION ? $version : self::MIN_VERSION;
	}

	private static function get_unknown_keys( array $marker ): array {
		return array_filter(
			array_diff_key( $marker, array_flip( self::KNOWN_WIDGET_KEYS ) ),
			fn ( $key ) => is_string( $key ) && preg_match( self::PART_PATTERN, $key ),
			ARRAY_FILTER_USE_KEY
		);
	}

	private static function sanitize_unknown_keys( array $marker ): array {
		$keys_over_limits = array_flip( self::get_unknown_keys_over_limits( $marker ) );
		$sanitized = [];

		foreach ( array_diff_key( self::get_unknown_keys( $marker ), $keys_over_limits ) as $key => $value ) {
			$sanitized_value = is_array( $value )
				? self::sanitize_tree( $value, self::STRUCTURE_KEY_PATTERN, self::MAX_STRUCTURE_DEPTH )
				: self::sanitize_leaf( $value );

			if ( null === $sanitized_value || [] === $sanitized_value ) {
				continue;
			}

			$sanitized[ $key ] = $sanitized_value;
		}

		return $sanitized;
	}

	private static function sanitize_tree( $tree, string $key_pattern, int $max_depth, int $depth = 1 ): array {
		if ( ! is_array( $tree ) ) {
			return [];
		}

		$sanitized = [];

		foreach ( $tree as $key => $value ) {
			if ( ! is_int( $key ) && 1 !== preg_match( $key_pattern, $key ) ) {
				continue;
			}

			$sanitized_value = is_array( $value )
				? self::sanitize_subtree( $value, $key_pattern, $max_depth, $depth )
				: self::sanitize_leaf( $value );

			if ( null !== $sanitized_value ) {
				$sanitized[ $key ] = $sanitized_value;
			}
		}

		return $sanitized;
	}

	private static function sanitize_subtree( array $subtree, string $key_pattern, int $max_depth, int $depth ): ?array {
		return $depth < $max_depth ? self::sanitize_tree( $subtree, $key_pattern, $max_depth, $depth + 1 ) : null;
	}

	private static function sanitize_leaf( $value ) {
		if ( is_bool( $value ) || is_int( $value ) || is_float( $value ) ) {
			return $value;
		}

		if ( is_string( $value ) ) {
			return sanitize_text_field( $value );
		}

		return null;
	}

	private static function exceeds_structure_depth( $value, int $depth = 1 ): bool {
		if ( ! is_array( $value ) ) {
			return false;
		}

		if ( $depth > self::MAX_STRUCTURE_DEPTH ) {
			return true;
		}

		foreach ( $value as $item ) {
			if ( self::exceeds_structure_depth( $item, $depth + 1 ) ) {
				return true;
			}
		}

		return false;
	}

	private static function exceeds_structure_size( $structure ): bool {
		return strlen( (string) wp_json_encode( $structure ) ) > self::MAX_STRUCTURE_BYTES;
	}
}
