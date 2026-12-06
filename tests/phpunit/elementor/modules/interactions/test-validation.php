<?php

use PHPUnit\Framework\TestCase;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\Interactions\Module;

use Elementor\Modules\Interactions\Validation;
use Elementor\Plugin;

require_once __DIR__ . '/utils.php';

/**
 *
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Validations
 *
 */
class Test_Validation extends TestCase {
	use Interactions_Utils;

	private string $original_atomic_default;

	protected function setUp(): void {
		parent::setUp();

		$this->original_atomic_default = Plugin::$instance->experiments->get_features( AtomicWidgetsModule::EXPERIMENT_NAME )['default'];

		Plugin::$instance->experiments->add_feature( Module::get_code_interactions_experiment_data() );
	}

	protected function tearDown(): void {
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, $this->original_atomic_default );

		parent::tearDown();
	}

	private function set_code_interactions_experiment( $state ) {
		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		Plugin::$instance->experiments->set_feature_default_state( Module::CODE_INTERACTIONS_EXPERIMENT_NAME, $state );
	}

	private function validate_element_with_interactions_count( $count ) {
		$interactions = [];
		for ( $i = 0; $i < $count; $i++ ) {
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

		return $validation->validate();
	}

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

	public function test_validate__will_throw_if_number_of_interactions_per_element_exceeds_the_limit_when_code_interactions_is_inactive() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );

		// Act & Assert
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Element 1 has more than ' . Module::MAX_INTERACTIONS_PER_ELEMENT . ' interactions' );

		$this->validate_element_with_interactions_count( Module::MAX_INTERACTIONS_PER_ELEMENT + 1 );
	}

	public function test_validate__will_not_throw_if_number_of_interactions_per_element_within_the_limit_when_code_interactions_is_inactive() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_INACTIVE );

		// Act & Assert
		$this->assertTrue( $this->validate_element_with_interactions_count( Module::MAX_INTERACTIONS_PER_ELEMENT ) );
	}

	public function test_validate__will_throw_if_number_of_interactions_per_element_exceeds_the_limit_when_code_interactions_is_active() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act & Assert
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Element 1 has more than ' . Module::MAX_INTERACTIONS_PER_ELEMENT_WITH_CODE_INTERACTIONS . ' interactions' );

		$this->validate_element_with_interactions_count( Module::MAX_INTERACTIONS_PER_ELEMENT_WITH_CODE_INTERACTIONS + 1 );
	}

	public function test_validate__will_not_throw_if_number_of_interactions_per_element_within_the_limit_when_code_interactions_is_active() {
		// Arrange
		$this->set_code_interactions_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act & Assert
		$this->assertTrue( $this->validate_element_with_interactions_count( Module::MAX_INTERACTIONS_PER_ELEMENT_WITH_CODE_INTERACTIONS ) );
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

	private function document_with_code_item( array $animation_overrides ): array {
		$interaction = $this->create_prop_type_interaction( 'load', 'code', 'in', '', 100, 0, '1' );
		$interaction['value']['animation']['value'] = array_merge( $interaction['value']['animation']['value'], $animation_overrides );

		return [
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
	}

	public function test_sanitize__keeps_a_valid_code_effect_item() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect() ] );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertSame( $document['elements'][0]['interactions'], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_code_effect_item_with_an_invalid_code_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'code_effect' => $this->create_code_effect( [] ) ] );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_a_code_effect_item_without_a_code_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [] );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}

	public function test_sanitize__removes_an_item_with_an_unknown_effect() {
		// Arrange.
		$document = $this->document_with_code_item( [ 'effect' => [ '$$type' => 'string', 'value' => 'unknown' ] ] );

		// Act.
		$result = $this->validation()->sanitize( $document );

		// Assert.
		$this->assertEquals( [], $result['elements'][0]['interactions'] );
	}
}
