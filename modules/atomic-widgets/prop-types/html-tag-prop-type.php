<?php

namespace Elementor\Modules\AtomicWidgets\PropTypes;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The HTML tag of an atomic container (flexbox, div block).
 *
 * Uses its own `$$type` so older versions can migrate newer tags back to `div`
 * via migrations/operations/string-to-html-tag.json. Values still typed `string`
 * (unmigrated data, pasted content, older integrations) are accepted and normalized.
 */
class Html_Tag_Prop_Type extends String_Prop_Type {
	public static function get_key(): string {
		return 'html-tag';
	}

	public function accepts_legacy_type( $type ): bool {
		return String_Prop_Type::get_key() === $type;
	}

	protected function is_transformable( $value ): bool {
		return parent::is_transformable( $this->normalize_type( $value ) );
	}

	public function sanitize( $value ) {
		return parent::sanitize( $this->normalize_type( $value ) );
	}

	private function normalize_type( $value ) {
		if ( is_array( $value ) && $this->accepts_legacy_type( $value['$$type'] ?? null ) ) {
			$value['$$type'] = static::get_key();
		}

		return $value;
	}
}
