<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;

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

	public static function can_author(): bool {
		return Custom_Attributes_Trust::can_current_user_save_unfiltered();
	}

	public static function is_active(): bool {
		return self::$depth > 0 && self::can_author();
	}
}
