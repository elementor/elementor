<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Core\Utils\Api\Parse_Result;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Stored site definitions are strict on save and tolerant on load: a widget saved by a newer version, or under looser
 * limits, keeps registering, so its copies don't disappear from pages. What this version can't use is left out of the
 * registered definition only; the stored data is never rewritten.
 */
class Stored_Definition_Validator {
	const TOLERATED_ERROR_CODES = [
		Definition_Error_Codes::PRESETS_LIMIT_EXCEEDED,
		Definition_Error_Codes::PRESET_OPTIONS_LIMIT_EXCEEDED,
	];
	const PATH_SEPARATOR = '.';

	private Widget_Definition_Validator $validator;
	private Stored_Style_Cleaner $style_cleaner;

	public function __construct( Widget_Definition_Validator $validator ) {
		$this->validator = $validator;
		$this->style_cleaner = new Stored_Style_Cleaner( new Style_Props_Rules() );
	}

	public function validate( array $definition ): Parse_Result {
		$result = $this->validate_without_unknown_keys( $definition );

		if ( ! $this->has_only_tolerated_errors( $result->errors() ) ) {
			$definition = $this->style_cleaner->clean( $definition );
			$result = $this->validate_without_unknown_keys( $definition );
		}

		return $this->has_only_tolerated_errors( $result->errors() )
			? Parse_Result::make()->wrap( $result->unwrap() )
			: $result;
	}

	/**
	 * Validation repeats because an unknown top-level key stops it before the nested keys are checked.
	 */
	private function validate_without_unknown_keys( array &$definition ): Parse_Result {
		$result = $this->validator->validate( $definition );

		while ( $this->strip_unknown_keys( $definition, $result->errors() ) ) {
			$result = $this->validator->validate( $definition );
		}

		return $result;
	}

	private function strip_unknown_keys( array &$definition, Parse_Errors $errors ): bool {
		$is_stripped = false;

		foreach ( $errors->all() as $error ) {
			$path = explode( self::PATH_SEPARATOR, $error['key'] );

			if ( $this->is_unknown_key( $error['error'], $path ) ) {
				$is_stripped = $this->unset_path( $definition, $path ) || $is_stripped;
			}
		}

		return $is_stripped;
	}

	/**
	 * Editor settings have their own error code, which also reports a value that isn't an array.
	 */
	private function is_unknown_key( string $error_code, array $path ): bool {
		if ( Definition_Error_Codes::TEMPLATE_EDITOR_SETTINGS_INVALID === $error_code ) {
			return Template_Rules::EDITOR_SETTINGS_KEY !== end( $path );
		}

		return Definition_Error_Codes::DEFINITION_KEY_UNKNOWN === $error_code;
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
