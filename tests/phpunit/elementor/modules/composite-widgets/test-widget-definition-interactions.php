<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/fixtures/composite-widget-id.php';

class Test_Widget_Definition_Interactions extends Elementor_Test_Base {
	const EXAMPLES_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/';
	const ICON_BUTTON_FIXTURE = __DIR__ . '/fixtures/icon-button.json';

	private Widget_Definition_Validator $validator;

	public function setUp(): void {
		parent::setUp();

		$this->validator = Widget_Definition_Validator::make();
	}

	public function test_validate__accepts_a_definition_without_interactions() {
		// Arrange.
		$definition = $this->icon_button();
		unset( $definition['interactions'] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__accepts_core_icon_button_with_interactions() {
		// Arrange.
		$module = new Module();

		// Act.
		$definition = $module->get_registry()->get( Icon_Button::ID );

		// Assert.
		$this->assertNotNull( $definition );
		$this->assertSame( 'Content', $definition['interactions']['sections'][0]['section'] );
		$this->assertSame(
			[ 'label', 'icon' ],
			array_map( fn ( array $field ) => $field['target']['part'], $definition['interactions']['sections'][0]['fields'] )
		);
	}

	public function test_validate__accepts_repeated_parts() {
		// Arrange.
		$definition = $this->read_json( self::EXAMPLES_DIR . 'pricing-card.json' );
		$definition['interactions']['sections'][1]['fields'][] = $this->field( 'Feature text', 'feature_text' );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_interactions_that_are_not_an_array() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = 'icon';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( 'interactions: ' . Definition_Error_Codes::DEFINITION_INVALID, $result->errors()->to_string() );
	}

	public function test_validate__rejects_unknown_keys_at_each_level() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			'extra' => true,
			'sections' => [
				[
					'section' => 'Content',
					'extra_section' => true,
					'fields' => [
						[
							'label' => 'Icon',
							'extra_field' => true,
							'target' => [
								'part' => 'icon',
								'extra_target' => true,
							],
						],
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.extra', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'interactions.sections.0.extra_section', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.0.extra_field', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.0.target.extra_target', Definition_Error_Codes::DEFINITION_KEY_UNKNOWN );
	}

	public function test_validate__rejects_bad_sections_and_duplicate_section_titles() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			'sections' => [
				'not-a-section',
				[
					'section' => '',
					'fields' => [ $this->field( 'Icon', 'icon' ) ],
				],
				[
					'section' => 'Empty',
					'fields' => [],
				],
				[
					'section' => 'Content',
					'fields' => [ $this->field( 'Icon', 'icon' ) ],
				],
				[
					'section' => 'Content',
					'fields' => [ $this->field( 'Label', 'label' ) ],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.sections.0', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.1', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.2', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.4', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assertCount( 4, $result->errors()->all() );
	}

	public function test_validate__rejects_bad_fields_and_targets() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			'sections' => [
				[
					'section' => 'Content',
					'fields' => [
						'not-a-field',
						[ 'target' => [ 'part' => 'icon' ] ],
						[
							'label' => '',
							'target' => [ 'part' => 'icon' ],
						],
						[
							'label' => 'Icon',
							'target' => 'icon',
						],
						[
							'label' => 'Icon',
							'target' => [ 'part' => '' ],
						],
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.sections.0.fields.0', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.1', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.2', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.3', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.4.target.part', Definition_Error_Codes::INTERACTIONS_INVALID );
	}

	public function test_validate__rejects_unknown_part_root_and_duplicate_part_across_sections() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			'sections' => [
				[
					'section' => 'First',
					'fields' => [
						$this->field( 'Missing', 'missing' ),
						$this->field( 'Root', 'root' ),
						$this->field( 'Icon', 'icon' ),
					],
				],
				[
					'section' => 'Second',
					'fields' => [
						$this->field( 'Icon again', 'icon' ),
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.sections.0.fields.0.target.part', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assert_has_error( $result, 'interactions.sections.0.fields.1.target.part', Definition_Error_Codes::TARGET_PART_IS_ROOT );
		$this->assert_has_error( $result, 'interactions.sections.1.fields.0.target.part', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assertCount( 3, $result->errors()->all() );
	}

	public function test_validate__rejects_a_part_inside_a_slot_and_accepts_the_slot_itself() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['interactions'] = [
			'sections' => [
				[
					'section' => 'Slots',
					'fields' => [
						$this->field( 'Slot title', 'slot_title' ),
						$this->field( 'Content', 'content' ),
					],
				],
			],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.sections.0.fields.0.target.part', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assertNotContains( 'interactions.sections.0.fields.1.target.part', array_column( $result->errors()->all(), 'key' ) );
	}

	public function test_build__adds_interactions_only_when_set() {
		// Arrange.
		$interactions = [
			'sections' => [
				[
					'section' => 'Content',
					'fields' => [ $this->field( 'Icon', 'icon' ) ],
				],
			],
		];

		// Act.
		$with_interactions = Widget_Definition::make( Composite_Widget_Id::TEST_PREFIX . 'button' )->interactions( $interactions )->build();
		$without_interactions = Widget_Definition::make( Composite_Widget_Id::TEST_PREFIX . 'button' )->build();

		// Assert.
		$this->assertSame( $interactions, $with_interactions['interactions'] );
		$this->assertArrayNotHasKey( 'interactions', $without_interactions );
	}

	private function field( string $label, string $part ): array {
		return [
			'label' => $label,
			'target' => [ 'part' => $part ],
		];
	}

	private function tabs_like_with_slot(): array {
		return [
			'id' => Composite_Widget_Id::build( 'tabs-like', 'widgets', 'test' ),
			'version' => 1,
			'source' => 'code',
			'title' => 'Tabs like',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[
						'elType' => 'e-flexbox',
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[
								'elType' => 'widget',
								'widgetType' => 'e-heading',
								'part' => 'slot_title',
							],
						],
					],
				],
			],
			'general' => [],
		];
	}

	private function assert_has_error( Parse_Result $result, string $path, string $code ): void {
		$this->assertContains(
			[
				'key' => $path,
				'error' => $code,
			],
			$result->errors()->all(),
			$result->errors()->to_string()
		);
	}

	private function icon_button(): array {
		return $this->read_json( self::ICON_BUTTON_FIXTURE );
	}

	private function read_json( string $path ): array {
		return json_decode( file_get_contents( $path ), true );
	}
}
