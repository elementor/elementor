<?php

use ElementorEditorTesting\Elementor_Test_Base;

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use Elementor\Modules\Interactions\Validation;

require_once __DIR__ . '/utils.php';

/**
 *
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validations
 *
 */
class Test_Validation extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();
		$this->grant_unfiltered_html_in_multisite();
	}
	use Interactions_Utils;

	private const SELECTED_OUT_OF_RANGE = Code_Effect_Options_Prop_Type::MAX_OPTIONS;

	private function validation() {
		return new Validation();
	}

	private function create_prop_type_interaction( $trigger = 'load', $effect = 'fade', $type = 'in', $direction = '', $duration = 300, $delay = 0, $interaction_id = null ) {
		$value = [
			'trigger' => [
				'$$type' => 'string',
				'value' => $trigger,
			],
			'animation' => [
				'$$type' => 'animation-preset-props',
				'value' => [
					'effect' => [
						'$$type' => 'string',
						'value' => $effect,
					],
					'type' => [
						'$$type' => 'string',
						'value' => $type,
					],
					'direction' => [
						'$$type' => 'string',
						'value' => $direction,
					],
					'timing_config' => [
						'$$type' => 'timing-config',
						'value' => [
							'duration' => [
								'$$type' => 'number',
								'value' => $duration,
							],
							'delay' => [
								'$$type' => 'number',
								'value' => $delay,
							],
						],
					],
				],
			],
		];

		if ( $interaction_id !== null ) {
			$value['interaction_id'] = [
				'$$type' => 'string',
				'value' => $interaction_id,
			];
		}

		return [
			'$$type' => 'interaction-item',
			'value' => $value,
		];
	}

	private function create_config_prop( array $config ) {
		$config_value = [];

		if ( array_key_exists( 'replay', $config ) ) {
			$config_value['replay'] = [
				'$$type' => 'boolean',
				'value' => (bool) $config['replay'],
			];
		}

		if ( array_key_exists( 'easing', $config ) ) {
			$config_value['easing'] = [
				'$$type' => 'string',
				'value' => $config['easing'],
			];
		}

		if ( array_key_exists( 'repeat', $config ) ) {
			$config_value['repeat'] = [
				'$$type' => 'string',
				'value' => $config['repeat'],
			];
		}

		if ( array_key_exists( 'times', $config ) ) {
			$config_value['times'] = [
				'$$type' => 'number',
				'value' => $config['times'],
			];
		}

		return [
			'$$type' => 'config',
			'value' => $config_value,
		];
	}

	private function mock_document_data() {
		return [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'elements' => [
						[
							'id' => '2',
							'elType' => 'widget',
							'widgetType' => 'e-heading',
						],
					],
				],
			],
		];
	}

	public function test_sanitize__will_not_affect_document_without_interactions() {
		$result = $this->validation()->sanitize( $this->mock_document_data() );

		$this->assertEquals( $result, [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'elements' => [
						[
							'id' => '2',
							'elType' => 'widget',
							'widgetType' => 'e-heading',
						],
					],
				],
			],
		] );
	}

	public function test_sanitize__will_strip_interactions_with_invalid_trigger() {
		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [
							$this->create_prop_type_interaction( 'invalid-trigger', 'fade', 'in' ),
						],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__will_accept_valid_prop_type_interactions() {
		$interaction1 = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0 );
		$interaction2 = $this->create_prop_type_interaction( 'scrollIn', 'slide', 'in', 'top', 200, 50 );

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction1 ],
						'version' => 1,
					] ),
					'elements' => [
						[
							'id' => '2',
							'elType' => 'widget',
							'widgetType' => 'e-heading',
							'interactions' => json_encode( [
								'items' => [ $interaction2 ],
								'version' => 1,
							] ),
						],
					],
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$expected = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction1 ],
						'version' => 1,
					] ),
					'elements' => [
						[
							'id' => '2',
							'elType' => 'widget',
							'widgetType' => 'e-heading',
							'interactions' => json_encode( [
								'items' => [ $interaction2 ],
								'version' => 1,
							] ),
						],
					],
				],
			],
		];

		$this->assertEquals( $expected, $result );
	}

	public function test_sanitize__keeps_multiple_items_on_the_same_element() {
		$scroll = $this->create_prop_type_interaction( 'scrollIn', 'slide', 'in', 'bottom', 650, 0, 'card-scroll' );
		$hover = $this->create_prop_type_interaction( 'hover', 'scale', 'in', '', 250, 0, 'card-hover' );

		$document = [
			'elements' => [
				[
					'id' => '5b7849a6',
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'interactions' => json_encode( [
						'items' => [ $scroll, $hover ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );
		$decoded = json_decode( $result['elements'][0]['interactions'], true );

		$this->assertCount( 2, $decoded['items'] );
		$this->assertSame( 'card-scroll', $decoded['items'][0]['value']['interaction_id']['value'] );
		$this->assertSame( 'card-hover', $decoded['items'][1]['value']['interaction_id']['value'] );
	}

	public function test_sanitize__keeps_item_when_optional_direction_is_omitted() {
		$scroll = $this->create_prop_type_interaction( 'scrollIn', 'slide', 'in', 'bottom', 650, 0, 'card-scroll' );
		$hover = $this->create_prop_type_interaction( 'hover', 'scale', 'in', '', 250, 0, 'card-hover' );
		unset( $hover['value']['animation']['value']['direction'] );

		$document = [
			'elements' => [
				[
					'id' => '5b7849a6',
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'interactions' => json_encode( [
						'items' => [ $scroll, $hover ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );
		$decoded = json_decode( $result['elements'][0]['interactions'], true );

		$this->assertCount( 2, $decoded['items'] );
		$this->assertSame( 'hover', $decoded['items'][1]['value']['trigger']['value'] );
		$this->assertArrayNotHasKey( 'direction', $decoded['items'][1]['value']['animation']['value'] );
	}

	public function test_sanitize__will_throw_if_number_of_interactions_per_element_exceeds_the_limit() {
		$interactions = [];
		for ( $i = 0; $i <= Validation::MAX_NUMBER_OF_INTERACTIONS; $i++ ) {
			$interactions[] = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0 );
		}

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => $interactions,
						'version' => 1,
					] ),
				],
			],
		];

		$this->expectException( \Exception::class );

		$validation = $this->validation();
		$validation->sanitize( $document );
		$validation->validate();
	}

	public function test_validate__will_not_throw_if_number_of_interactions_per_element_within_the_limit() {
		$interactions = [];
		for ( $i = 0; $i < Validation::MAX_NUMBER_OF_INTERACTIONS; $i++ ) {
			$interactions[] = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0 );
		}

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => $interactions,
						'version' => 1,
					] ),
				],
			],
		];

		$validation = $this->validation();
		$validation->sanitize( $document );
		$validation->validate();

		$this->assertTrue( true, 'No exception was thrown' );
	}

	public function test_validate__will_not_throw_if_breakpoints_prop_is_valid() {
		$interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );

		$interaction['value']['breakpoints'] = [
			'$$type' => 'interaction-breakpoints',
			'value' => [
				'excluded' => [
					'$$type' => 'excluded-breakpoints',
					'value' => [
						[ '$$type' => 'string', 'value' => 'desktop' ],
						[ '$$type' => 'string', 'value' => 'tablet' ],
					],
				],
			],
		];

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [
							$interaction,
						],
						'version' => 1,
					] ),
				],
			],
		];

		$validation = $this->validation();
		$result = $validation->sanitize( $document );
		$validation->validate();

		$expected_interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );

		$expected_interaction['value']['breakpoints'] = [
			'$$type' => 'interaction-breakpoints',
			'value' => [
				'excluded' => [
					'$$type' => 'excluded-breakpoints',
					'value' => [
						[ '$$type' => 'string', 'value' => 'desktop' ],
						[ '$$type' => 'string', 'value' => 'tablet' ],
					],
				],
			],
		];

		$this->assertEquals( [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [
							$expected_interaction
						],
						'version' => 1,
					] ),
				],
			],
		], $result );
	}

	public function test_sanitize__will_accept_valid_repeat_times_config() {
		$interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );
		$interaction['value']['animation']['value']['config'] = $this->create_config_prop( [
			'replay' => false,
			'easing' => 'easeIn',
			'repeat' => 'times',
			'times' => 3,
		] );

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$this->assertNotEmpty( $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__will_accept_interaction_with_empty_repeat_mode() {
		$interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );
		$interaction['value']['animation']['value']['config'] = $this->create_config_prop( [
			'replay' => false,
			'easing' => 'easeIn',
			'repeat' => '',
			'times' => 1,
		] );

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$this->assertNotEmpty( $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__will_strip_interaction_with_invalid_repeat_mode() {
		$interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );
		$interaction['value']['animation']['value']['config'] = $this->create_config_prop( [
			'replay' => false,
			'easing' => 'easeIn',
			'repeat' => 'invalid',
		] );

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__will_accept_all_diagonal_directions() {
		$diagonal_directions = [ 'top-left', 'top-right', 'bottom-left', 'bottom-right' ];

		foreach ( $diagonal_directions as $direction ) {
			$interaction = $this->create_prop_type_interaction( 'load', 'slide', 'in', $direction, 300, 0 );

			$document = [
				'elements' => [
					[
						'id' => '1',
						'elType' => 'e-flexbox',
						'settings' => [],
						'interactions' => json_encode( [
							'items' => [ $interaction ],
							'version' => 1,
						] ),
					],
				],
			];

			$result = $this->validation()->sanitize( $document );

			$this->assertNotEmpty(
				$result['elements'][0]['interactions'],
				"Direction '$direction' should be accepted but was stripped."
			);
		}
	}

	public function test_sanitize__will_strip_interaction_with_invalid_diagonal_direction() {
		$invalid_directions = [ 'top-top', 'left-right', 'top-bottom', 'left-left', 'invalid', 'top-invalid' ];

		foreach ( $invalid_directions as $direction ) {
			$interaction = $this->create_prop_type_interaction( 'load', 'slide', 'in', $direction, 300, 0 );

			$document = [
				'elements' => [
					[
						'id' => '1',
						'elType' => 'e-flexbox',
						'settings' => [],
						'interactions' => json_encode( [
							'items' => [ $interaction ],
							'version' => 1,
						] ),
					],
				],
			];

			$result = $this->validation()->sanitize( $document );

			$this->assertEquals(
				[],
				$result['elements'][0]['interactions'],
				"Direction '$direction' should be stripped but was accepted."
			);
		}
	}

	public function test_sanitize__will_accept_interaction_with_times_when_repeat_is_loop() {
		$interaction = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );
		$interaction['value']['animation']['value']['config'] = $this->create_config_prop( [
			'replay' => false,
			'easing' => 'easeIn',
			'repeat' => 'loop',
			'times' => 3,
		] );

		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $interaction ],
						'version' => 1,
					] ),
				],
			],
		];

		$result = $this->validation()->sanitize( $document );

		$this->assertNotEmpty( $result['elements'][0]['interactions'] );
	}

	private function code_item( array $animation_overrides, string $interaction_id = '1' ): array {
		$interaction = $this->create_prop_type_interaction( 'load', 'code', 'in', '', 100, 0, $interaction_id );
		$interaction['value']['animation']['value'] = array_merge( $interaction['value']['animation']['value'], $animation_overrides );

		return $interaction;
	}

	private function document_with_code_item( array $animation_overrides, string $interaction_id = '1' ): array {
		return [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [
						'items' => [ $this->code_item( $animation_overrides, $interaction_id ) ],
						'version' => 1,
					] ),
				],
			],
		];
	}

	public function test_sanitize__keeps_a_valid_code_effect_item_while_authoring() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect() ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertSame( $document['elements'][0]['interactions'], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_new_code_effect_item_when_not_authoring() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect() ] );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_a_stored_code_effect_item_when_not_authoring() {
		// Arrange.
		$animation_overrides = [ 'code_effect' => $this->create_code_effect() ];
		$document = $this->document_with_code_item( $animation_overrides );
		$validation = new Validation( [ '1' => $this->code_item( $animation_overrides ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertSame( $document['elements'][0]['interactions'], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_selected_and_param_value_changes_on_a_stored_code_effect_item() {
		// Arrange.
		$second_option = $this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => 'Second' ] ] );
		$stored_effect = $this->create_code_effect( [ $this->create_code_effect_option(), $second_option ], 0 );
		$edited_param = $this->create_code_effect_param( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 1.8, 'unit' => 'px' ] ] ] );
		$edited_effect = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $edited_param ] ), $second_option ], 1 );
		$document = $this->document_with_code_item( [ 'code_effect' => $edited_effect ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertSame( $document['elements'][0]['interactions'], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__restores_the_stored_code_when_an_editor_save_changes_it() {
		// Arrange.
		$stored_effect = $this->create_code_effect();
		$modified_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $modified_option ] ) ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__keeps_a_stored_code_ref_when_an_editor_save_sends_the_same_code_inline() {
		// Arrange.
		$code = '({ element }) => { element.dataset.ran = "1"; }';
		$ref_option = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( $code ) ) ] );
		$inline_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] );
		$stored_effect = $this->create_code_effect( [ $ref_option ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $inline_option ] ) ], 'temp-1' );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__removes_a_code_ref_to_unknown_code_while_authoring() {
		// Arrange.
		$unknown_ref = Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( 'never stored' ) );
		$option = $this->create_code_effect_option( [ 'code' => $unknown_ref ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $option ] ) ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_a_code_ref_to_stored_code_while_authoring() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( '({ element }) => { element.dataset.ran = "stored"; }' );
		$option = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( $hash ) ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $option ] ) ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertSame( $document['elements'][0]['interactions'], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_a_new_code_effect_item_whose_code_is_already_stored_for_a_user_who_can_author() {
		// Arrange.
		$code = '({ element }) => { element.dataset.reused = "1"; }';
		Code_Effect_Source_Store::put( $code );
		$ref_option = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( $code ) ) ] );
		$inline_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] );

		// Act.
		$ref_result = $this->validation()->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $ref_option ] ) ], 'temp-1' ) );
		$inline_result = $this->validation()->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $inline_option ] ) ], 'temp-2' ) );

		// Assert.
		$this->assertNotEmpty( $ref_result['elements'][0]['interactions'] );
		$this->assertNotEmpty( $inline_result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_new_code_effect_item_whose_code_is_already_stored_for_a_user_who_cannot_author() {
		// Arrange.
		$code = '({ element }) => { element.dataset.reused = "1"; }';
		Code_Effect_Source_Store::put( $code );
		$ref_option = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( $code ) ) ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $ref_option ] ) ], 'temp-1' );
		add_filter( 'user_has_cap', function ( $caps ) {
			$caps['unfiltered_html'] = false;

			return $caps;
		} );

		if ( is_multisite() ) {
			revoke_super_admin( get_current_user_id() );
		}

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_new_code_effect_item_with_unknown_code_even_for_a_user_who_can_author() {
		// Arrange.
		$stored_code = '({ element }) => { element.dataset.stored = "1"; }';
		Code_Effect_Source_Store::put( $stored_code );
		$stored_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $stored_code ] ] );
		$unknown_inline = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ] );
		$unknown_ref = $this->create_code_effect_option( [ 'code' => Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( 'never stored' ) ) ] );

		// Act.
		$inline_result = $this->validation()->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $unknown_inline ] ) ], 'temp-1' ) );
		$ref_result = $this->validation()->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $unknown_ref ] ) ], 'temp-2' ) );
		$mixed_result = $this->validation()->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $stored_option, $unknown_inline ] ) ], 'temp-3' ) );

		// Assert.
		$this->assertEquals( [], $inline_result['elements'][0]['interactions'] );
		$this->assertEquals( [], $ref_result['elements'][0]['interactions'] );
		$this->assertEquals( [], $mixed_result['elements'][0]['interactions'] );
	}

	public function test_sanitize__restores_the_stored_param_definition_when_an_editor_save_changes_it() {
		// Arrange.
		$stored_effect = $this->create_code_effect();
		$changed_param = $this->create_code_effect_param( [ 'max' => [ '$$type' => 'number', 'value' => 10 ] ] );
		$changed_effect = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $changed_param ] ) ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $changed_effect ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__restores_a_stored_code_effect_the_editor_save_omits() {
		// Arrange.
		$stored_effect = $this->create_code_effect();
		$document = $this->document_with_code_item( [] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__removes_a_stored_code_effect_item_with_an_invalid_param_value() {
		// Arrange.
		$stored_effect = $this->create_code_effect();
		$out_of_range_param = $this->create_code_effect_param( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 99, 'unit' => 'px' ] ] ] );
		$edited_effect = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $out_of_range_param ] ) ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $edited_effect ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_a_duplicated_code_effect_item_with_a_temp_id_and_its_edited_values() {
		// Arrange.
		$stored_effect = $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option() ], 0 );
		$edited_param = $this->create_code_effect_param( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 1.8, 'unit' => 'px' ] ] ] );
		$edited_effect = $this->create_code_effect( [ $this->create_code_effect_option( [], [ $edited_param ] ), $this->create_code_effect_option() ], 1 );
		$document = $this->document_with_code_item( [ 'code_effect' => $edited_effect ], 'temp-abc' );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $edited_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__removes_a_code_effect_item_with_a_temp_id_when_its_definition_changed() {
		// Arrange.
		$modified_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $modified_option ] ) ], 'temp-abc' );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $this->create_code_effect() ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_code_effect_item_with_a_temp_id_when_nothing_is_stored() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect() ], 'temp-abc' );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_the_stored_options_when_an_editor_save_sends_more_or_fewer_options() {
		// Arrange.
		$stored_effect = $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option() ] );
		$extra_option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => 'alert(1)' ] ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$with_more = $validation->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $this->create_code_effect_option(), $this->create_code_effect_option(), $extra_option ] ) ] ) );
		$with_fewer = $validation->sanitize( $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $this->create_code_effect_option() ] ) ] ) );

		// Assert.
		foreach ( [ $with_more, $with_fewer ] as $result ) {
			$saved = json_decode( $result['elements'][0]['interactions'], true );
			$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
		}
	}

	public function test_sanitize__keeps_the_stored_option_order_when_an_editor_save_reorders_options() {
		// Arrange.
		$first = $this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => 'First' ] ] );
		$second = $this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => 'Second' ] ] );
		$stored_effect = $this->create_code_effect( [ $first, $second ] );
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [ $second, $first ] ) ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( $stored_effect, $saved['items'][0]['value']['animation']['value']['code_effect'] );
	}

	public function test_sanitize__removes_a_stored_code_effect_item_with_a_selected_out_of_range() {
		// Arrange.
		$stored_effect = $this->create_code_effect();
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( null, self::SELECTED_OUT_OF_RANGE ) ] );
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $stored_effect ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__does_not_restore_a_stored_code_effect_item_the_editor_removed() {
		// Arrange.
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [] ] ] ];
		$validation = new Validation( [ '1' => $this->code_item( [ 'code_effect' => $this->create_code_effect() ] ) ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$this->assertArrayNotHasKey( 'interactions', $result['elements'][0] );
	}

	public function test_sanitize__drops_a_code_effect_payload_from_an_item_with_another_effect() {
		// Arrange.
		$item = $this->create_prop_type_interaction( 'load', 'fade', 'in', '', 100, 0, '1' );
		$item['value']['animation']['value']['code_effect'] = $this->create_code_effect();
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [], 'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ) ] ] ];

		// Act.
		$editor_result = $this->validation()->sanitize( $document );
		$authoring_result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		foreach ( [ $editor_result, $authoring_result ] as $result ) {
			$saved = json_decode( $result['elements'][0]['interactions'], true );
			$this->assertCount( 1, $saved['items'] );
			$this->assertArrayNotHasKey( 'code_effect', $saved['items'][0]['value']['animation']['value'] );
		}
	}

	public function test_sanitize__removes_a_code_effect_item_with_an_invalid_code_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [] ) ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_code_effect_item_without_a_code_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_an_item_with_an_unknown_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'effect' => [ '$$type' => 'string', 'value' => 'unknown' ] ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	/**
	 * @dataProvider additional_effects
	 */
	public function test_sanitize__removes_an_additional_effect_item_without_its_payload( string $effect ) {
		// Arrange.
		$document = $this->document_with_code_item( [ 'effect' => [ '$$type' => 'string', 'value' => $effect ] ] );

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_an_item_with_a_code_only_trigger_and_a_non_code_effect() {
		// Arrange.
		$item = $this->create_prop_type_interaction( 'doubleClick', 'fade', 'in', '', 100, 0, 'plain' );
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [], 'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ) ] ] ];

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEmpty( $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_an_item_with_a_code_only_trigger_and_a_code_effect() {
		// Arrange.
		$item = $this->code_item( [ 'code_effect' => $this->create_code_effect() ] );
		$item['value']['trigger']['value'] = 'longPress';
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [], 'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ) ] ] ];

		// Act.
		$result = Code_Effect_Authoring::run( fn() => $this->validation()->sanitize( $document ) );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( 'longPress', $saved['items'][0]['value']['trigger']['value'] );
	}

	public function test_sanitize__removes_an_item_with_an_unknown_trigger() {
		// Arrange.
		$item = $this->create_prop_type_interaction( 'unknown', 'fade', 'in', '', 100, 0, 'plain' );
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [], 'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ) ] ] ];

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEmpty( $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__keeps_a_stored_code_only_trigger_item_when_not_authoring() {
		// Arrange.
		$item = $this->code_item( [ 'code_effect' => $this->create_code_effect() ] );
		$item['value']['trigger']['value'] = 'drag';
		$document = [ 'elements' => [ [ 'id' => '1', 'elType' => 'e-flexbox', 'settings' => [], 'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ) ] ] ];
		$validation = new Validation( [ '1' => $item ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertSame( 'drag', $saved['items'][0]['value']['trigger']['value'] );
		$this->assertSame( 0, $validation->get_stripped_count() );
	}

	public function test_get_stripped_count__returns_exact_count_of_dropped_code_effects() {
		// Arrange.
		$stored = $this->code_item( [ 'id' => 'stored-1', 'code_effect' => $this->create_code_effect() ] );
		$dropped_one = $this->code_item( [ 'id' => 'new-1', 'code_effect' => $this->create_code_effect( [ 'code' => 'alert(1)' ] ) ] );
		$dropped_two = $this->code_item( [ 'id' => 'new-2', 'code_effect' => $this->create_code_effect( [ 'code' => 'alert(2)' ] ) ] );
		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [ 'items' => [ $stored, $dropped_one, $dropped_two ], 'version' => 1 ] ),
				],
			],
		];
		$validation = new Validation( [ 'stored-1' => $stored ] );

		// Act.
		$result = $validation->sanitize( $document );

		// Assert.
		$saved = json_decode( $result['elements'][0]['interactions'], true );
		$this->assertCount( 1, $saved['items'] );
		$this->assertSame( 2, $validation->get_stripped_count() );
	}

	public function test_get_stripped_count__returns_zero_when_authoring_is_active() {
		// Arrange.
		$this->act_as_admin();
		$this->grant_unfiltered_html_in_multisite();
		$item = $this->code_item( [ 'id' => 'new-1', 'code_effect' => $this->create_code_effect( [ 'code' => 'alert(1)' ] ) ] );
		$document = [
			'elements' => [
				[
					'id' => '1',
					'elType' => 'e-flexbox',
					'settings' => [],
					'interactions' => json_encode( [ 'items' => [ $item ], 'version' => 1 ] ),
				],
			],
		];
		$validation = new Validation();

		// Act.
		Code_Effect_Authoring::run( fn() => $validation->sanitize( $document ) );

		// Assert.
		$this->assertSame( 0, $validation->get_stripped_count() );
	}

	public function additional_effects(): array {
		return array_map( fn( $effect ) => [ $effect ], Presets::ADDITIONAL_EFFECTS );
	}

	private function grant_unfiltered_html_in_multisite(): void {
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
	}

	public function test_is_valid_interaction_item__does_not_fail_on_a_config_without_a_value() {
		// Arrange.
		$item = $this->create_prop_type_interaction();
		$item['value']['animation']['value']['config'] = [ '$$type' => 'animation-config' ];

		// Act.
		$is_valid = $this->validation()->is_valid_interaction_item( $item );

		// Assert.
		$this->assertTrue( $is_valid );
	}
}
