<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Ref_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effect_Value extends Effect_Value {
	protected static function get_effect(): string {
		return Presets::CODE_EFFECT;
	}

	protected static function get_key(): string {
		return Code_Effect_Prop_Type::ANIMATION_KEY;
	}

	protected static function get_prop_type(): Prop_Type {
		return Union_Prop_Type::make()
			->add_prop_type( Code_Effect_Prop_Type::make() )
			->add_prop_type( Code_Effect_Ref_Prop_Type::make() );
	}
}
