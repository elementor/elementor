<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Option_Prop_Type extends Object_Prop_Type {
	const MAX_NAME_LENGTH = 60;
	const MIN_FX_VERSION = 1;

	public static function get_key(): string {
		return 'code-effect-option';
	}

	protected function validate_value( $value ): bool {
		return parent::validate_value( $value ) && $this->has_valid_fx_version( $value );
	}

	private function has_valid_fx_version( array $value ): bool {
		if ( ! isset( $value['fx_version'] ) ) {
			return true;
		}

		$version = (float) $value['fx_version']['value'];

		return floor( $version ) === $version && $version >= self::MIN_FX_VERSION;
	}

	protected function define_shape(): array {
		return [
			'name' => String_Prop_Type::make()
				->regex( sprintf( '/\A[^\r\n]{1,%d}\z/u', self::MAX_NAME_LENGTH ) )
				->required()
				->description( 'Option name shown in the option select. One line, up to ' . self::MAX_NAME_LENGTH . ' characters' ),
			'code' => Code_Prop_Type::make()
				->required()
				->description( 'Function expression source of the effect' ),
			'fx_version' => Number_Prop_Type::make()
				->description( 'Version of the fx contract the code was written against. Whole number, ' . self::MIN_FX_VERSION . ' or higher' ),
			'params' => Code_Effect_Params_Prop_Type::make()
				->description( 'Settings the user can edit, read by the code as params' ),
		];
	}
}
