<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Authoring {
	private static int $depth = 0;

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
