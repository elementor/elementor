<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Validated_Save {
	private static ?string $validated_value = null;

	/** @var array<int, bool> */
	private static array $marked = [];

	public static function mark( int $document_id ): void {
		self::$marked[ $document_id ] = true;
	}

	public static function run_if_marked( int $document_id, string $value, callable $callback ) {
		if ( empty( self::$marked[ $document_id ] ) ) {
			return $callback();
		}

		unset( self::$marked[ $document_id ] );

		return self::run( $value, $callback );
	}

	public static function run( string $value, callable $callback ) {
		$previous_value = self::$validated_value;
		self::$validated_value = $value;

		try {
			return $callback();
		} finally {
			self::$validated_value = $previous_value;
		}
	}

	/**
	 * Matching the exact value keeps meta hooks that write other data during the update fully sanitized.
	 */
	public static function is_validated( string $value ): bool {
		return self::$validated_value === $value;
	}
}
