<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Validated_Save {
	private static int $depth = 0;

	/** @var array<int, bool> */
	private static array $marked = [];

	public static function mark( int $document_id ): void {
		self::$marked[ $document_id ] = true;
	}

	public static function run_if_marked( int $document_id, callable $callback ) {
		if ( empty( self::$marked[ $document_id ] ) ) {
			return $callback();
		}

		unset( self::$marked[ $document_id ] );

		return self::run( $callback );
	}

	public static function run( callable $callback ) {
		++self::$depth;

		try {
			return $callback();
		} finally {
			--self::$depth;
		}
	}

	public static function is_active(): bool {
		return self::$depth > 0;
	}
}
