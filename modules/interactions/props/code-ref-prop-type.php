<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Plain_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Ref_Prop_Type extends Plain_Prop_Type {
	// Backward compatibility, do not change to "const". Keep name in uppercase.
	// phpcs:ignore
	static $KIND = 'string';

	const HASH_PATTERN = '/\A[0-9a-f]{64}\z/';

	public static function get_key(): string {
		return 'code-ref';
	}

	public static function is_valid_hash( $hash ): bool {
		return is_string( $hash ) && 1 === preg_match( self::HASH_PATTERN, $hash );
	}

	public static function is_ref( $code ): bool {
		return is_array( $code ) && self::get_key() === ( $code['$$type'] ?? null ) && self::is_valid_hash( $code['value'] ?? null );
	}

	public static function make_ref( string $hash ): array {
		return [
			'$$type' => self::get_key(),
			'value' => $hash,
		];
	}

	protected function validate_value( $value ): bool {
		return self::is_valid_hash( $value );
	}

	protected function sanitize_value( $value ) {
		return (string) $value;
	}

	public function to_json_schema(): array {
		return $this->wrap_json_schema( [
			'type' => 'string',
			'pattern' => trim( self::HASH_PATTERN, '/' ),
		] );
	}
}
