<?php

use Elementor\Modules\Interactions\Code_Effect_Limits;
use Elementor\Modules\Interactions\Props\Code_Effect_Option_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Params_Prop_Type;
use PHPUnit\Framework\TestCase;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Limits extends TestCase {

	public function test_to_array__mirrors_the_prop_type_constants() {
		// Act.
		$limits = Code_Effect_Limits::to_array();

		// Assert.
		$this->assertSame( [
			'minOptions' => Code_Effect_Options_Prop_Type::MIN_OPTIONS,
			'maxOptions' => Code_Effect_Options_Prop_Type::MAX_OPTIONS,
			'maxNameLength' => Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH,
			'maxParams' => Code_Effect_Params_Prop_Type::MAX_PARAMS,
			'maxLabelLength' => Code_Effect_Param_Prop_Type::MAX_LABEL_LENGTH,
			'maxTextLength' => Code_Effect_Param_Prop_Type::MAX_TEXT_LENGTH,
			'maxSelectOptions' => Code_Effect_Param_Prop_Type::MAX_SELECT_OPTIONS,
			'paramControls' => Code_Effect_Param_Prop_Type::controls(),
		], $limits );
	}

	public function test_to_array__exposes_five_options_and_every_param_control() {
		// Act.
		$limits = Code_Effect_Limits::to_array();

		// Assert.
		$this->assertSame( 5, $limits['maxOptions'] );
		$this->assertEqualsCanonicalizing( [ 'number', 'slider', 'text', 'select', 'color', 'switch' ], $limits['paramControls'] );
	}
}
