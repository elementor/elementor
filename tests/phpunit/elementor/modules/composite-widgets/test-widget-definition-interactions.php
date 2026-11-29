<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Definition_Interactions extends Elementor_Test_Base {
	const EXAMPLES_DIR = __DIR__ . '/../../../../../modules/composite-widgets/schema/examples/';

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

	public function test_validate__accepts_repeated_parts() {
		// Arrange.
		$definition = $this->read_example( 'pricing-card.json' );
		$definition['interactions'][] = [
			'label' => 'Feature text',
			'part' => 'feature_text',
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
	}

	public function test_validate__rejects_interactions_that_are_not_a_list() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = 'icon';

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( 'interactions: ' . Definition_Error_Codes::DEFINITION_INVALID, $result->errors()->to_string() );
	}

	public function test_validate__rejects_entries_without_a_label_or_a_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			'icon',
			[ 'part' => 'icon' ],
			[
				'label' => '',
				'part' => 'icon',
			],
			[ 'label' => 'Icon' ],
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		foreach ( array_keys( $definition['interactions'] ) as $index ) {
			$this->assert_has_error( $result, "interactions.{$index}", Definition_Error_Codes::INTERACTIONS_INVALID );
		}
	}

	public function test_validate__rejects_an_unknown_part_the_root_and_a_duplicate_part() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['interactions'] = [
			$this->entry( 'missing' ),
			$this->entry( 'root' ),
			$this->entry( 'icon' ),
			$this->entry( 'icon' ),
		];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.0.part', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assert_has_error( $result, 'interactions.1.part', Definition_Error_Codes::TARGET_PART_IS_ROOT );
		$this->assert_has_error( $result, 'interactions.3.part', Definition_Error_Codes::INTERACTIONS_INVALID );
		$this->assertCount( 3, $result->errors()->all() );
	}

	public function test_validate__rejects_a_part_inside_a_slot() {
		// Arrange.
		$definition = $this->tabs_like_with_slot();
		$definition['interactions'] = [ $this->entry( 'slot_title' ), $this->entry( 'content' ) ];

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, 'interactions.0.part', Definition_Error_Codes::TARGET_PART_NOT_FOUND );
		$this->assertNotContains( 'interactions.1.part', array_column( $result->errors()->all(), 'key' ) );
	}

	public function test_build__adds_interactions_only_when_set() {
		// Arrange.
		$interactions = [ $this->entry( 'icon' ) ];

		// Act.
		$with_interactions = Widget_Definition::make( 'test/button' )->interactions( $interactions )->build();
		$without_interactions = Widget_Definition::make( 'test/button' )->build();

		// Assert.
		$this->assertSame( $interactions, $with_interactions['interactions'] );
		$this->assertArrayNotHasKey( 'interactions', $without_interactions );
	}

	private function entry( string $part ): array {
		return [
			'label' => 'Section',
			'part' => $part,
		];
	}

	private function tabs_like_with_slot(): array {
		return [
			'id' => 'test/tabs-like',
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
		return $this->read_example( 'icon-button.json' );
	}

	private function read_example( string $file ): array {
		return json_decode( file_get_contents( self::EXAMPLES_DIR . $file ), true );
	}
}
