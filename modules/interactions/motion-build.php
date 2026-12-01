<?php

namespace Elementor\Modules\Interactions;

use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Motion_Build {
	const PRESETS = 'motion-presets';
	const CODE_EFFECTS = 'motion-code-effects';
	const CODE_EFFECTS_DRAG = 'motion-code-effects-drag';

	const CODE_EFFECT_KEY = 'code_effect';
	const DRAG_TRIGGER = 'drag';

	private const BUILD_RANK = [
		self::PRESETS => 0,
		self::CODE_EFFECTS => 1,
		self::CODE_EFFECTS_DRAG => 2,
	];

	private static $selected_build = self::PRESETS;

	public static function for_interactions( array $elements_interactions ): string {
		if ( ! Module::is_code_interactions_active() ) {
			return self::PRESETS;
		}

		if ( self::has_trigger( $elements_interactions, self::DRAG_TRIGGER ) ) {
			return self::CODE_EFFECTS_DRAG;
		}

		if ( self::has_key( $elements_interactions, self::CODE_EFFECT_KEY ) ) {
			return self::CODE_EFFECTS;
		}

		return self::PRESETS;
	}

	public static function for_preview(): string {
		return Module::is_code_interactions_active() ? self::CODE_EFFECTS_DRAG : self::PRESETS;
	}

	public static function register_script() {
		wp_register_script(
			Module::HANDLE_MOTION_JS,
			self::get_url( self::PRESETS ),
			[],
			ELEMENTOR_VERSION,
			true
		);
	}

	public static function require_build( string $build ) {
		if ( self::BUILD_RANK[ $build ] > self::BUILD_RANK[ self::$selected_build ] ) {
			self::$selected_build = $build;
		}

		if ( ! has_filter( 'script_loader_src', [ self::class, 'filter_script_src' ] ) ) {
			add_filter( 'script_loader_src', [ self::class, 'filter_script_src' ], 10, 2 );
		}
	}

	public static function reset() {
		self::$selected_build = self::PRESETS;
	}

	public static function filter_script_src( $src, $handle ) {
		if ( Module::HANDLE_MOTION_JS !== $handle || self::PRESETS === self::$selected_build ) {
			return $src;
		}

		return add_query_arg( 'ver', ELEMENTOR_VERSION, self::get_url( self::$selected_build ) );
	}

	private static function get_url( string $build ): string {
		$suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		return ELEMENTOR_ASSETS_URL . 'js/' . $build . $suffix . '.js';
	}

	private static function has_key( array $data, string $key ): bool {
		foreach ( $data as $item_key => $value ) {
			if ( $item_key === $key ) {
				return true;
			}

			if ( is_array( $value ) && self::has_key( $value, $key ) ) {
				return true;
			}
		}

		return false;
	}

	private static function has_trigger( array $data, string $trigger ): bool {
		if ( isset( $data['trigger'] ) && self::unwrap( $data['trigger'] ) === $trigger ) {
			return true;
		}

		foreach ( $data as $value ) {
			if ( is_array( $value ) && self::has_trigger( $value, $trigger ) ) {
				return true;
			}
		}

		return false;
	}

	private static function unwrap( $prop_value ) {
		return is_array( $prop_value ) ? ( $prop_value['value'] ?? null ) : $prop_value;
	}
}
