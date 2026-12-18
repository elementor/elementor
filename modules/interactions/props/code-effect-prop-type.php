<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Prop_Type extends Object_Prop_Type {
	const ANIMATION_KEY = 'code_effect';

	public static function get_key(): string {
		return 'code-effect';
	}

	protected function define_shape(): array {
		return [
			'ref' => String_Prop_Type::make()
				->required()
				->description( 'ID of the reusable code effect entity' ),
			'params' => Code_Effect_Params_Prop_Type::make()
				->description( 'Param values for this element usage' ),
		];
	}

	public function get_default() {
		return null;
	}

	protected function validate_value( $value ): bool {
		if ( ! parent::validate_value( $value ) ) {
			return false;
		}

		$ref = $value['ref']['value'] ?? '';

		return is_string( $ref ) && '' !== $ref;
	}
}
