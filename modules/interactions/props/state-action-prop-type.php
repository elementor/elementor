<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Object_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\Interactions\Validators\State_Action_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class State_Action_Prop_Type extends Object_Prop_Type {
	public static function get_key(): string {
		return 'state-action';
	}

	protected function define_shape(): array {
		return [
			'action' => String_Prop_Type::make()->enum( State_Action_Value::ACTIONS ),
			'key' => String_Prop_Type::make(),
			'value' => String_Prop_Type::make(),
			'min' => String_Prop_Type::make(),
			'max' => String_Prop_Type::make(),
			'state' => String_Prop_Type::make(),
		];
	}
}
