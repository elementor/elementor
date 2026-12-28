<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Initial_States;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Render_Classes;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Initial_State_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/initial-state-widget-fixture.php';

class Test_Initial_States extends Elementor_Test_Base {
	private Native_Widgets $native_widgets;

	public function setUp(): void {
		parent::setUp();

		$this->native_widgets = Native_Widgets::make( [ Initial_State_Widget_Fixture::class ] );
	}

	/**
	 * @dataProvider initial_position_provider
	 */
	public function test_render__only_the_initial_item_starts_in_the_state( ?int $position, string $expected_card_id ) {
		// Arrange.
		$definition = Initial_State_Widget_Fixture::definition()->build();
		$rendered_parts = new Rendered_Widget_Parts();
		$rendered_parts->register_hooks();
		( new Widget_Render_Classes( fn () => [ Initial_State_Widget_Fixture::ID => $definition ], $rendered_parts, new Initial_States( $this->native_widgets ) ) )->register_hooks();

		// Act.
		$html = $this->render_cards( $position );

		// Assert.
		preg_match_all( '/<div[^>]*class="[^"]*\be--selected\b[^"]*"[^>]*>/', $html, $matches );

		$this->assertCount( 1, $matches[0] );
		$this->assertStringContainsString( 'data-id="' . $expected_card_id . '"', $matches[0][0] );
	}

	public function initial_position_provider(): array {
		return [
			'unset uses the default' => [ null, 'card2' ],
			'first' => [ 1, 'card1' ],
			'below range uses the first' => [ 0, 'card1' ],
			'above range uses the last' => [ 9, 'card3' ],
		];
	}

	public function test_validate__accepts_a_repeater_item_with_a_number_setting() {
		// Act.
		$result = Widget_Definition_Validator::make( $this->native_widgets )->validate( Initial_State_Widget_Fixture::definition()->build() );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_initial_state_provider
	 */
	public function test_validate__rejects_an_invalid_initial_state( string $part, string $state, string $setting, string $invalid_key ) {
		// Arrange.
		$definition = Initial_State_Widget_Fixture::definition()->initial_state( $part, $state, $setting )->build();

		// Act.
		$result = Widget_Definition_Validator::make( $this->native_widgets )->validate( $definition );

		// Assert.
		$this->assertSame( "initial_states.1.{$invalid_key}: " . Definition_Error_Codes::INITIAL_STATE_INVALID, $result->errors()->to_string() );
	}

	public function invalid_initial_state_provider(): array {
		return [
			'part that does not repeat' => [ 'cards', Style_States::SELECTED, 'initial_card', 'part' ],
			'pseudo state' => [ 'card', Style_States::HOVER, 'initial_card', 'state' ],
			'missing setting' => [ 'card', Style_States::SELECTED, 'missing', 'setting' ],
			'setting that is not a number' => [ 'card', Style_States::SELECTED, 'name', 'setting' ],
		];
	}

	private function render_cards( ?int $position ): string {
		$marker = [
			'id' => Initial_State_Widget_Fixture::ID,
			'version' => 1,
		];

		if ( null !== $position ) {
			$marker['config'] = [ 'initial_card' => Number_Prop_Type::generate( $position ) ];
		}

		$root = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'root',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => $marker,
			'settings' => [],
			'elements' => [
				[
					'id' => 'cards',
					'elType' => 'e-flexbox',
					'part' => 'cards',
					'settings' => [],
					'elements' => array_map( fn ( string $id ) => [
						'id' => $id,
						'elType' => 'e-flexbox',
						'part' => 'card',
						'settings' => [],
						'elements' => [],
					], [ 'card1', 'card2', 'card3' ] ),
				],
			],
		] );

		ob_start();
		$root->print_element();

		return (string) ob_get_clean();
	}
}
