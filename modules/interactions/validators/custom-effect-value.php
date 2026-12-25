<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\Interactions\Props\Custom_Effect_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Custom_Effect_Value extends Effect_Value {
	protected static function get_effect(): string {
		return 'custom';
	}

	protected static function get_key(): string {
		return 'custom_effect';
	}

	protected static function get_prop_type(): Prop_Type {
		return Custom_Effect_Prop_Type::make();
	}
}
