<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\Mcp\Abilities\Utils\Llm_Guidance_Builder;
use PHPUnit\Framework\TestCase;

class Test_Llm_Guidance_Builder extends TestCase {

	public function test_build__omits_allowed_parents_for_panel_visible_widgets() {
		$config = [
			'show_in_panel' => true,
			'meta' => [ 'is_container' => false ],
		];
		$parents_index = [
			'e-paragraph' => [ 'e-form-success-message', 'e-form-error-message' ],
		];

		$guidance = Llm_Guidance_Builder::build( $config, 'e-paragraph', $parents_index );

		$this->assertArrayNotHasKey( 'nesting', $guidance );
	}

	public function test_build__includes_allowed_parents_for_panel_hidden_structural_children() {
		$config = [
			'show_in_panel' => false,
			'meta' => [ 'is_container' => false ],
		];
		$parents_index = [
			'e-list-item' => [ 'e-list' ],
		];

		$guidance = Llm_Guidance_Builder::build( $config, 'e-list-item', $parents_index );

		$this->assertSame( [ 'e-list' ], $guidance['nesting']['allowed_parents'] );
	}

	public function test_build__structural_atomic_element_default_styles_include_e_con_shell_width() {
		$config = [
			'elType' => 'e-tab',
			'atomic' => true,
			'show_in_panel' => false,
			'meta' => [ 'is_container' => false ],
		];

		$guidance = Llm_Guidance_Builder::build( $config, 'e-tab', [] );

		$this->assertSame( '100%', $guidance['default_styles']['width'] );
	}

	public function test_build__atomic_widget_default_styles_exclude_e_con_shell_width() {
		$config = [
			'elType' => 'widget',
			'atomic' => true,
			'show_in_panel' => true,
			'meta' => [ 'is_container' => false ],
		];

		$guidance = Llm_Guidance_Builder::build( $config, 'e-heading', [] );

		$this->assertArrayNotHasKey( 'default_styles', $guidance );
	}

	public function test_build__includes_allowed_child_types_for_containers() {
		$config = [
			'show_in_panel' => true,
			'meta' => [ 'is_container' => true ],
			'allowed_child_types' => [ 'e-list-item' ],
		];

		$guidance = Llm_Guidance_Builder::build( $config, 'e-list', [] );

		$this->assertTrue( $guidance['can_have_children'] );
		$this->assertSame( [ 'e-list-item' ], $guidance['nesting']['allowed_child_types'] );
		$this->assertArrayNotHasKey( 'allowed_parents', $guidance['nesting'] );
	}

	public function test_build__default_styles_ignores_descendant_base_styles() {
		// Arrange
		$config = [
			'elType' => 'e-form',
			'atomic' => true,
			'show_in_panel' => true,
			'meta' => [ 'is_container' => true ],
			'base_styles_dictionary' => [
				'base' => 'e-form-base',
				'base .e-form-checkbox-row' => 'e-form-base .e-form-checkbox-row',
			],
			'base_styles' => [
				'e-form-base' => [
					'variants' => [
						[
							'meta' => [
								'breakpoint' => Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP,
								'state' => null,
							],
							'props' => [
								'align-items' => String_Prop_Type::generate( 'flex-start' ),
								'gap' => Size_Prop_Type::generate( [ 'size' => 10, 'unit' => 'px' ] ),
								'padding' => Size_Prop_Type::generate( [ 'size' => 20, 'unit' => 'px' ] ),
							],
						],
					],
				],
				'e-form-base .e-form-checkbox-row' => [
					'variants' => [
						[
							'meta' => [
								'breakpoint' => null,
								'state' => null,
							],
							'props' => [
								'align-items' => String_Prop_Type::generate( 'center' ),
								'gap' => Size_Prop_Type::generate( [ 'size' => 8, 'unit' => 'px' ] ),
								'padding' => Size_Prop_Type::generate( [ 'size' => 0, 'unit' => 'px' ] ),
							],
						],
					],
				],
			],
		];

		// Act
		$guidance = Llm_Guidance_Builder::build( $config, 'e-form', [] );

		// Assert
		$this->assertSame( '20px', $guidance['default_styles']['padding'] );
		$this->assertSame( '10px', $guidance['default_styles']['gap'] );
		$this->assertSame( 'flex-start', $guidance['default_styles']['align-items'] );
	}

	public function test_build__default_styles_ignores_secondary_and_pseudo_base_styles() {
		// Arrange
		$config = [
			'elType' => 'widget',
			'atomic' => true,
			'show_in_panel' => true,
			'meta' => [ 'is_container' => false ],
			'base_styles_dictionary' => [
				'base' => 'e-heading-base',
				'link-base' => 'e-heading-link-base',
			],
			'base_styles' => [
				'e-heading-base' => [
					'variants' => [
						[
							'meta' => [
								'breakpoint' => null,
								'state' => null,
							],
							'props' => [
								'margin' => Size_Prop_Type::generate( [ 'size' => 0, 'unit' => 'px' ] ),
							],
						],
					],
				],
				'e-heading-link-base' => [
					'variants' => [
						[
							'meta' => [
								'breakpoint' => null,
								'state' => null,
							],
							'props' => [
								'cursor' => String_Prop_Type::generate( 'pointer' ),
							],
						],
					],
				],
			],
		];

		// Act
		$guidance = Llm_Guidance_Builder::build( $config, 'e-heading', [] );

		// Assert
		$this->assertSame( '0px', $guidance['default_styles']['margin'] );
		$this->assertArrayNotHasKey( 'cursor', $guidance['default_styles'] );
	}

	public function test_build__default_styles_ignores_non_default_state_and_breakpoint_variants() {
		// Arrange
		$config = [
			'elType' => 'widget',
			'atomic' => true,
			'show_in_panel' => true,
			'meta' => [ 'is_container' => false ],
			'base_styles_dictionary' => [
				'base' => 'e-form-input-base',
			],
			'base_styles' => [
				'e-form-input-base' => [
					'variants' => [
						[
							'meta' => [
								'breakpoint' => Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP,
								'state' => null,
							],
							'props' => [
								'padding' => Size_Prop_Type::generate( [ 'size' => 12, 'unit' => 'px' ] ),
								'outline-style' => String_Prop_Type::generate( 'solid' ),
							],
						],
						[
							'meta' => [
								'breakpoint' => Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP,
								'state' => Style_States::FOCUS,
							],
							'props' => [
								'outline-style' => String_Prop_Type::generate( 'none' ),
							],
						],
						[
							'meta' => [
								'breakpoint' => Breakpoints_Manager::BREAKPOINT_KEY_MOBILE,
								'state' => null,
							],
							'props' => [
								'padding' => Size_Prop_Type::generate( [ 'size' => 4, 'unit' => 'px' ] ),
							],
						],
					],
				],
			],
		];

		// Act
		$guidance = Llm_Guidance_Builder::build( $config, 'e-form-input', [] );

		// Assert
		$this->assertSame( '12px', $guidance['default_styles']['padding'] );
		$this->assertSame( 'solid', $guidance['default_styles']['outline-style'] );
	}
}
