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

	const VERSION = '14.10.1';

	const CODE_EFFECT_KEY = 'code_effect';
	const DRAG_TRIGGER = 'drag';

	public static function for_interactions( array $elements_interactions ): string {
		if ( self::has_trigger( $elements_interactions, self::DRAG_TRIGGER ) ) {
			return self::CODE_EFFECTS_DRAG;
		}

		if ( self::has_key( $elements_interactions, self::CODE_EFFECT_KEY ) ) {
			return self::CODE_EFFECTS;
		}

		return self::PRESETS;
	}

	public static function register_script( string $build ) {
		wp_deregister_script( Module::HANDLE_MOTION_JS );

		wp_register_script(
			Module::HANDLE_MOTION_JS,
			self::get_url( $build ),
			[],
			self::VERSION,
			true
		);
	}

	private static function get_url( string $build ): string {
		$suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		return ELEMENTOR_ASSETS_URL . 'lib/motion/' . $build . $suffix . '.js';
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
