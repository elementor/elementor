<?php

namespace Elementor\Modules\Interactions\Code_Effects;

use Elementor\Modules\Interactions\Props\Code_Effect_Params_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effects_Data_Validator {
	const MIN_FX_VERSION = 1;
	const MAX_NAME_LENGTH = 60;

	public static function validate_name( string $name ): bool {
		return 1 <= mb_strlen( $name ) && mb_strlen( $name ) <= self::MAX_NAME_LENGTH && ! preg_match( '/[\r\n]/u', $name );
	}

	public static function validate_payload( array $payload ): bool {
		$code = $payload['code'] ?? null;
		$fx_version = $payload['fx_version'] ?? null;
		$params = $payload['params'] ?? [];

		if ( ! is_string( $code ) || '' === $code ) {
			return false;
		}

		if ( ! is_int( $fx_version ) && ! ( is_numeric( $fx_version ) && (int) $fx_version == $fx_version ) ) {
			return false;
		}

		if ( (int) $fx_version < self::MIN_FX_VERSION ) {
			return false;
		}

		if ( ! is_array( $params ) ) {
			return false;
		}

		return self::validate_params_definitions( $params );
	}

	public static function validate_params_definitions( array $params ): bool {
		if ( empty( $params ) ) {
			return true;
		}

		$wrapped = [
			'$$type' => 'code-effect-params',
			'value' => $params,
		];

		return Code_Effect_Params_Prop_Type::make()->validate( $wrapped );
	}

	public static function validate_element_params( array $params ): bool {
		return self::validate_params_definitions( $params );
	}

	public static function normalize_payload( array $input ): array {
		return [
			'code' => (string) ( $input['code'] ?? '' ),
			'fx_version' => (int) ( $input['fx_version'] ?? self::MIN_FX_VERSION ),
			'params' => is_array( $input['params'] ?? null ) ? $input['params'] : [],
		];
	}
}
