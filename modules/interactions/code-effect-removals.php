<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Removals {
	const RESPONSE_KEY = 'code_effects_removed';

	private static int $count = 0;

	public static function record( int $count ): void {
		self::$count += $count;
	}

	public static function consume(): int {
		$count = self::$count;
		self::$count = 0;

		return $count;
	}

	public static function reset(): void {
		self::$count = 0;
	}
}
