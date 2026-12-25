<?php

namespace Elementor\Modules\Variables\Classes;

use Elementor\Modules\AtomicWidgets\PropsResolver\Transformers_Registry;
use Elementor\Modules\Variables\PropTypes\Color_Variable_Prop_Type;
use Elementor\Modules\Variables\PropTypes\Font_Variable_Prop_Type;
use Elementor\Modules\Variables\PropTypes\Size_Variable_Prop_Type;
use Elementor\Modules\Variables\Transformers\Global_Variable_Transformer;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Variables
 * @group Elementor\Modules\Variables\Classes
 */
class Test_Style_Transformers extends TestCase {

	public function test_append_to__registers_global_variable_transformer_for_variable_prop_types() {
		$registry = new Transformers_Registry();

		( new Style_Transformers() )->append_to( $registry );

		$keys = [
			Color_Variable_Prop_Type::get_key(),
			Font_Variable_Prop_Type::get_key(),
			Size_Variable_Prop_Type::get_key(),
		];

		foreach ( $keys as $key ) {
			$this->assertInstanceOf( Global_Variable_Transformer::class, $registry->get( $key ) );
		}
	}
}