<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Props\Code_Effect_Option_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Params_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Limits {
	public static function to_array(): array {
		return [
			'minOptions' => Code_Effect_Options_Prop_Type::MIN_OPTIONS,
			'maxOptions' => Code_Effect_Options_Prop_Type::MAX_OPTIONS,
			'maxNameLength' => Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH,
			'maxParams' => Code_Effect_Params_Prop_Type::MAX_PARAMS,
			'maxLabelLength' => Code_Effect_Param_Prop_Type::MAX_LABEL_LENGTH,
			'maxTextLength' => Code_Effect_Param_Prop_Type::MAX_TEXT_LENGTH,
			'maxSelectOptions' => Code_Effect_Param_Prop_Type::MAX_SELECT_OPTIONS,
			'paramControls' => Code_Effect_Param_Prop_Type::controls(),
		];
	}
}
