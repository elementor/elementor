<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Prop_Type extends Object_Prop_Type {
	const ANIMATION_KEY = 'code_effect';
	const DEFAULT_SELECTED = 0;

	public static function get_key(): string {
		return 'code-effect';
	}

	protected function define_shape(): array {
		return [
			'selected' => Number_Prop_Type::make()
				->default( self::DEFAULT_SELECTED )
				->description( 'Index of the option that runs. An integer from 0 to the number of options minus 1. Defaults to 0' ),
			'options' => Code_Effect_Options_Prop_Type::make()
				->required()
				->description( 'Alternative implementations of the effect. Only the selected one runs' ),
		];
	}

	public function get_default() {
		return null;
	}

	protected function validate_value( $value ): bool {
		if ( ! parent::validate_value( $value ) ) {
			return false;
		}

		$selected = $value['selected']['value'] ?? self::DEFAULT_SELECTED;

		return is_int( $selected ) && $selected >= 0 && $selected < count( $value['options']['value'] );
	}
}
