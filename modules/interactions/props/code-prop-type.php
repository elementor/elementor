<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Plain_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Prop_Type extends Plain_Prop_Type {
	// Backward compatibility, do not change to "const". Keep name in uppercase.
	// phpcs:ignore
	static $KIND = 'string';

	const MAX_LENGTH = 20000;

	public static function get_key(): string {
		return 'code';
	}

	public static function is_within_max_length( string $code ): bool {
		return mb_strlen( $code, 'UTF-8' ) <= self::MAX_LENGTH;
	}

	protected function validate_value( $value ): bool {
		return is_string( $value ) && '' !== $value && self::is_within_max_length( $value );
	}

	protected function sanitize_value( $value ) {
		return (string) $value;
	}

	public function to_json_schema(): array {
		return $this->wrap_json_schema( [
			'type' => 'string',
			'maxLength' => self::MAX_LENGTH,
		] );
	}
}
