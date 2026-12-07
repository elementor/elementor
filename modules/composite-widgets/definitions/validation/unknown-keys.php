<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The key lists are the `properties` of the matching JSON schema definitions: a test keeps them in sync.
 */
class Unknown_Keys {
	public static function validate( array $data, array $allowed_keys, string $path, Parse_Errors $errors ): void {
		foreach ( array_diff( array_keys( $data ), $allowed_keys ) as $key ) {
			$errors->add( '' === $path ? (string) $key : "{$path}.{$key}", Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		}
	}
}
