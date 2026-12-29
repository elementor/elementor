<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Core\Utils\Api\Parse_Result;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Stored site definitions are strict on save and tolerant on load: a widget saved by a newer version, or under looser
 * limits, keeps registering, so its copies don't disappear from pages. The stored data is never rewritten.
 */
class Stored_Definition_Validator {
	const TOLERATED_ERROR_CODES = [
		Definition_Error_Codes::PRESETS_LIMIT_EXCEEDED,
		Definition_Error_Codes::PRESET_OPTIONS_LIMIT_EXCEEDED,
	];
	const PATH_SEPARATOR = '.';

	private Widget_Definition_Validator $validator;

	public function __construct( Widget_Definition_Validator $validator ) {
		$this->validator = $validator;
	}

	/**
	 * Validation repeats because an unknown top-level key stops it before the nested keys are checked.
	 */
	public function validate( array $definition ): Parse_Result {
		$result = $this->validator->validate( $definition );

		while ( $this->strip_unknown_keys( $definition, $result->errors() ) ) {
			$result = $this->validator->validate( $definition );
		}

		return $this->has_only_tolerated_errors( $result->errors() )
			? Parse_Result::make()->wrap( $result->unwrap() )
			: $result;
	}

	private function strip_unknown_keys( array &$definition, Parse_Errors $errors ): bool {
		$is_stripped = false;

		foreach ( $errors->all() as $error ) {
			if ( Definition_Error_Codes::DEFINITION_KEY_UNKNOWN === $error['error'] ) {
				$is_stripped = $this->unset_path( $definition, explode( self::PATH_SEPARATOR, $error['key'] ) ) || $is_stripped;
			}
		}

		return $is_stripped;
	}

	private function unset_path( array &$data, array $path ): bool {
		$key = array_shift( $path );

		if ( ! array_key_exists( $key, $data ) ) {
			return false;
		}

		if ( empty( $path ) ) {
			unset( $data[ $key ] );
			return true;
		}

		return is_array( $data[ $key ] ) && $this->unset_path( $data[ $key ], $path );
	}

	private function has_only_tolerated_errors( Parse_Errors $errors ): bool {
		return [] === array_diff( array_column( $errors->all(), 'error' ), self::TOLERATED_ERROR_CODES );
	}
}
