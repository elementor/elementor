<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Ref_Prop_Type extends Object_Prop_Type {
	const MAX_REF_LENGTH = 64;
	const REF_PATTERN = '/\A[A-Za-z0-9_-]{1,64}\z/';

	public static function get_key(): string {
		return 'code-effect-ref';
	}

	protected function define_shape(): array {
		return [
			'ref' => String_Prop_Type::make()
				->regex( self::REF_PATTERN )
				->required()
				->description( 'ID of a reusable code effect. Letters, digits, hyphens and underscores, up to ' . self::MAX_REF_LENGTH . ' characters' ),
			'params' => Code_Effect_Params_Prop_Type::make()
				->description( 'Param values for this usage of the reusable code effect' ),
		];
	}

	public function get_default() {
		return null;
	}
}
