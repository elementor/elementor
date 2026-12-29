<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Empty_States;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Empty_State_Widget_Fixture;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/empty-state-widget-fixture.php';

class Test_Empty_States extends Elementor_Test_Base {
	public function tearDown(): void {
		remove_all_filters( Empty_States::FILTER );

		parent::tearDown();
	}

	/**
	 * @dataProvider caption_provider
	 */
	public function test_render__marks_a_listed_part_whose_text_is_empty( ?string $caption, bool $expected_empty ) {
		// Arrange.
		$this->register_render_hooks();

		// Act.
		$html = $this->render( $this->document( $caption ) );

		// Assert.
		$this->assertSame( $expected_empty, $this->has_empty_class( 'caption', $html ) );
		$this->assertFalse( $this->has_empty_class( 'title', $html ) );
	}

	public function caption_provider(): array {
		return [
			'text' => [ 'Happy customers', false ],
			'empty' => [ '', true ],
			'white space and no-break spaces' => [ " \u{00A0}&nbsp; ", true ],
			'tags around nothing' => [ '<strong> </strong>', true ],
			'text in a tag' => [ '<strong>Hi</strong>', false ],
			'a line break and a zero-width space' => [ '<br>&#8203;', true ],
			'a script and nothing else' => [ '<script>alert(1)</script>', true ],
			'an entity that is a character' => [ '&amp;', false ],
		];
	}

	public function test_render__leaves_an_empty_part_the_definition_does_not_list() {
		// Arrange.
		$this->register_render_hooks();
		$document = $this->document( 'Caption' );
		$document['elements'][0]['settings']['paragraph'] = Escaped_Html_Prop_Type::generate( '' );

		// Act.
		$html = $this->render( $document );

		// Assert.
		$this->assertFalse( $this->has_empty_class( 'title', $html ) );
	}

	public function test_validate__accepts_a_part_and_its_text_prop() {
		// Act.
		$result = Widget_Definition_Validator::make( Native_Widgets::make( [] ) )->validate( Empty_State_Widget_Fixture::definition()->build() );

		// Assert.
		$this->assertTrue( $result->is_valid(), $result->errors()->to_string() );
	}

	/**
	 * @dataProvider invalid_empty_states_provider
	 */
	public function test_validate__rejects_invalid_empty_states( $empty_states, string $expected_error ) {
		// Arrange.
		$definition = Empty_State_Widget_Fixture::definition()->build();
		$definition['empty_states'] = $empty_states;

		// Act.
		$result = Widget_Definition_Validator::make( Native_Widgets::make( [] ) )->validate( $definition );

		// Assert.
		$this->assertSame( $expected_error, $result->errors()->to_string() );
	}

	public function invalid_empty_states_provider(): array {
		$valid = [
			'part' => 'caption',
			'prop' => 'paragraph',
		];
		$invalid = Definition_Error_Codes::EMPTY_STATE_INVALID;

		return [
			'not a list' => [ 'caption', "empty_states: {$invalid}" ],
			'entry that is not an array' => [ [ 'caption' ], "empty_states.0: {$invalid}" ],
			'unknown part' => [ [ [ 'part' => 'missing', 'prop' => 'paragraph' ] ], "empty_states.0.part: {$invalid}" ],
			'prop the part does not have' => [ [ [ 'part' => 'caption', 'prop' => 'title' ] ], "empty_states.0.prop: {$invalid}" ],
			'unknown key' => [ [ $valid + [ 'extra' => true ] ], 'empty_states.0.extra: ' . Definition_Error_Codes::DEFINITION_KEY_UNKNOWN ],
			'same part twice' => [ [ $valid, $valid ], "empty_states.1: {$invalid}" ],
			'a wrong prop, then the part with its right prop' => [ [ [ 'part' => 'caption', 'prop' => 'title' ], $valid ], "empty_states.0.prop: {$invalid}" ],
		];
	}

	private function document( ?string $caption ): array {
		return [
			'id' => 'root',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => Empty_State_Widget_Fixture::ID,
				'version' => 1,
			],
			'settings' => [],
			'elements' => [
				$this->text( 'title', 'Title' ),
				$this->text( 'caption', $caption ),
			],
		];
	}

	private function text( string $part, ?string $text ): array {
		return [
			'id' => $part,
			'elType' => 'widget',
			'widgetType' => 'e-paragraph',
			'part' => $part,
			'settings' => null === $text ? [] : [ 'paragraph' => Escaped_Html_Prop_Type::generate( $text ) ],
			'elements' => [],
		];
	}

	private function render( array $element ): string {
		ob_start();
		Plugin::$instance->elements_manager->create_element_instance( $element )->print_element();

		return (string) ob_get_clean();
	}

	private function register_render_hooks(): void {
		$definition = Empty_State_Widget_Fixture::definition()->build();
		$rendered_parts = new Rendered_Widget_Parts();

		$rendered_parts->register_hooks();
		( new Empty_States( fn () => [ Empty_State_Widget_Fixture::ID => $definition ], $rendered_parts ) )->register_hooks();
	}

	private function has_empty_class( string $element_id, string $html ): bool {
		preg_match( '/<[a-z]+\s[^>]*data-interaction-id="' . $element_id . '"[^>]*>/', $html, $match );

		$this->assertNotEmpty( $match, "No element {$element_id} in: {$html}" );

		return 1 === preg_match( '/\bclass="[^"]*\be--empty\b/', $match[0] );
	}
}
