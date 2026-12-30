<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Interactions;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Interactions\Declared_Events;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Handler_Widget_Fixture;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Initial_State_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/handler-widget-fixture.php';
require_once __DIR__ . '/../fixtures/initial-state-widget-fixture.php';

class Test_Declared_Events extends Elementor_Test_Base {
	const NOT_FIRED_WARNING = 'interaction_event_not_fired';

	private Native_Widgets $native_widgets;
	private Widget_Definition_Validator $validator;

	public function setUp(): void {
		parent::setUp();

		$this->native_widgets = Native_Widgets::make( [ Handler_Widget_Fixture::class, Initial_State_Widget_Fixture::class ] );
		$this->validator = Widget_Definition_Validator::make( $this->native_widgets );
	}

	public function tearDown(): void {
		remove_all_filters( Interactions_Applier::DECLARED_EVENTS_FILTER );

		parent::tearDown();
	}

	/**
	 * @dataProvider placed_copy_provider
	 */
	public function test_apply__accepts_listeners_the_widget_event_reaches( string $element_id, bool $is_accepted ) {
		// Arrange.
		$registry = new Widgets_Definitions_Registry( $this->validator, new Definition_Migrator( Migrations_Orchestrator::make() ) );
		$registry->register( Handler_Widget_Fixture::definition() );
		( new Declared_Events( fn () => $registry, $this->native_widgets ) )->register_hooks();
		$node = [];
		$index = [ $element_id => &$node ];

		// Act.
		$result = $this->make_applier()->apply( $index, [ $element_id => [ $this->listener() ] ], $this->page() );

		// Assert.
		$this->assertSame( $is_accepted ? [] : [ self::NOT_FIRED_WARNING ], $result['warnings']->codes() );
		$this->assertSame( $is_accepted, isset( $node['interactions'] ) );
	}

	public function placed_copy_provider(): array {
		return [
			'the part that fires it' => [ 'label', true ],
			'the root, its ancestor' => [ 'root', true ],
			'another part' => [ 'slot', false ],
			'slot content' => [ 'slotchild', false ],
			'outside the widget' => [ 'page', false ],
		];
	}

	public function test_validate__accepts_a_template_listener_to_the_widget_event() {
		// Arrange.
		$definition = $this->with_listener( Handler_Widget_Fixture::definition()->build(), 0 );

		// Act.
		$result = $this->validate_with_code_interactions( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
		$this->assertCount( 1, $result->unwrap()['template']['elements'][0]['interactions']['items'] );
	}

	public function test_validate__rejects_a_template_listener_the_event_does_not_reach() {
		// Arrange.
		$definition = $this->with_listener( Handler_Widget_Fixture::definition()->build(), 1 );

		// Act.
		$result = $this->validate_with_code_interactions( $definition );

		// Assert.
		$this->assertStringContainsString( Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID, $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_event_provider
	 */
	public function test_validate__rejects_an_invalid_event( string $name, string $part, string $label, string $invalid_key ) {
		// Arrange.
		$definition = Handler_Widget_Fixture::definition()->event( $name, $part, $label )->build();

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( "events.1.{$invalid_key}: " . Definition_Error_Codes::EVENT_INVALID, $result->errors()->to_string() );
	}

	public function invalid_event_provider(): array {
		return [
			'name format' => [ 'Label Shown', 'label', 'Label shown', 'name' ],
			'duplicate name' => [ Handler_Widget_Fixture::LABEL_EVENT, 'root', 'Again', 'name' ],
			'missing part' => [ 'label-shown', 'missing', 'Label shown', 'part' ],
			'empty label' => [ 'label-shown', 'label', '', 'label' ],
		];
	}

	public function test_validate__rejects_events_on_a_widget_without_a_handler() {
		// Arrange.
		$definition = Initial_State_Widget_Fixture::definition()->event( 'card-enter', 'card', 'Card enters' )->build();

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( Widget_Definition::EVENTS_KEY . ': ' . Definition_Error_Codes::EVENTS_UNSUPPORTED, $result->errors()->to_string() );
	}

	private function validate_with_code_interactions( array $definition ) {
		$template_interactions = new \Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions( $this->make_applier() );
		$property = new \ReflectionProperty( $this->validator, 'template_interactions' );
		$property->setAccessible( true );
		$property->setValue( $this->validator, $template_interactions );

		return $this->validator->validate( $definition );
	}

	private function make_applier(): Interactions_Applier {
		return new Interactions_Applier( null, fn () => true, null, fn () => true );
	}

	private function with_listener( array $definition, int $child_index ): array {
		$definition['template']['elements'][ $child_index ]['interactions'] = [ $this->listener() ];

		return $definition;
	}

	private function listener(): array {
		return [
			'trigger' => Presets::EVENT_TRIGGER,
			'animation' => [
				'effect' => Presets::CODE_EFFECT,
				'type' => 'in',
				'event' => Handler_Widget_Fixture::LABEL_EVENT,
				'code_effect' => [
					'selected' => 0,
					'options' => [
						[
							'name' => 'Fade',
							'code' => 'fx.animate( element, { opacity: 1 } );',
						],
					],
				],
			],
		];
	}

	private function page(): array {
		return [
			[
				'id' => 'page',
				'elType' => 'e-flexbox',
				'elements' => [
					[
						'id' => 'root',
						'elType' => 'e-flexbox',
						'part' => 'root',
						'widget' => [
							'id' => Handler_Widget_Fixture::ID,
							'version' => 1,
						],
						'elements' => [
							[
								'id' => 'label',
								'elType' => 'widget',
								'widgetType' => 'e-heading',
								'part' => 'label',
							],
							[
								'id' => 'slot',
								'elType' => 'e-flexbox',
								'part' => 'content',
								'slot' => true,
								'elements' => [
									[
										'id' => 'slotchild',
										'elType' => 'widget',
										'widgetType' => 'e-heading',
									],
								],
							],
						],
					],
				],
			],
		];
	}
}
