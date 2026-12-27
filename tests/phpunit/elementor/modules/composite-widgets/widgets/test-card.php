<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\AtomicWidgets\Styles\Styles_Renderer;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Card\Card;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Card extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_core_card';

	public function test_registry__registers_the_card_with_its_sections_and_presets() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( [ 'Content', 'Card link', 'Hover' ], array_column( $definition['general'], 'section' ) );
		$this->assertSame( [ 'Presets', 'Quick access' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame(
			[ 'layout', 'ratio', 'look', 'align' ],
			array_column( array_merge( ...array_column( $definition['style']['sections'], 'fields' ) ), 'id' )
		);
		$this->assertContains(
			[
				'label' => 'Gap',
				'style_prop' => 'gap',
				'targets' => [ 'body' ],
			],
			$definition['style']['sections'][1]['fields']
		);
	}

	public function test_definition__the_slot_field_sits_between_the_text_and_the_button() {
		// Act.
		$fields = $this->get_registered_definition()['general'][0]['fields'];

		// Assert.
		$this->assertSame( [ 'Image', 'Label', 'Title', 'Text', 'Slot', 'Button' ], array_column( $fields, 'label' ) );
		$this->assertSame(
			[
				'label' => 'Slot',
				'target' => [ 'part' => 'extra' ],
				'removable' => true,
			],
			$fields[4]
		);
	}

	public function test_create__a_new_copy_starts_without_its_slot() {
		// Arrange.
		$definition = $this->get_registered_definition();

		// Act.
		$instance_parts = $this->collect_parts( $this->create_instance() );

		// Assert.
		$this->assertContains( 'extra', $this->collect_parts( $definition['template'] ) );
		$this->assertNotContains( 'extra', $instance_parts );
		$this->assertContains( 'button', $instance_parts );
	}

	public function test_definition__has_no_custom_css() {
		// Act.
		$style = wp_json_encode( $this->get_registered_definition()['style'] );

		// Assert.
		$this->assertStringNotContainsString( 'custom_css', $style );
	}

	public function test_render__a_new_copy_renders_its_content_presets_and_handler_settings() {
		// Arrange.
		$instance = $this->create_instance();

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root', $html );
		$this->assertStringContainsString( 'Add a short title here', $html );
		$this->assertStringContainsString( 'Learn more', $html );
		$this->assertStringContainsString( 'href="' . Card::DEFAULT_LINK . '"', $html );
		$this->assertStringNotContainsString( '--layout--', $html );
		$this->assertStringContainsString( 'data-e-handler="' . Card::ID . '"', html_entity_decode( $html ) );
		$this->assertEquals(
			[
				'hover' => Card::HOVER_ZOOM,
				'speed' => [
					'size' => Card::DEFAULT_SPEED_SECONDS,
					'unit' => 's',
				],
			],
			$this->get_handler_settings( $html )
		);
	}

	public function test_create__a_new_copy_slides_in_with_an_interaction() {
		// Act.
		$items = $this->create_instance()['interactions']['items'];

		// Assert.
		$this->assertCount( 1, $items );

		$animation = $items[0]['value']['animation']['value'];

		$this->assertSame( 'scrollIn', $items[0]['value']['trigger']['value'] );
		$this->assertSame( 'slide', $animation['effect']['value'] );
		$this->assertSame( 'in', $animation['type']['value'] );
		$this->assertSame( 'bottom', $animation['direction']['value'] );
		$this->assertSame( 'easeIn', $animation['config']['value']['easing']['value'] );
		$this->assertEquals(
			[
				'size' => 600,
				'unit' => 'ms',
			],
			$animation['timing_config']['value']['duration']['value']
		);
	}

	public function test_render__a_chosen_hover_effect_reaches_the_handler() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = [ 'hover' => String_Prop_Type::generate( Card::HOVER_TILT ) ];

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertSame( Card::HOVER_TILT, $this->get_handler_settings( $html )['hover'] );
	}

	public function test_render__the_alignment_moves_the_text_and_the_button() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget']['values']['presets']['align'] = 'center';

		// Act.
		$html = $this->render( $instance );

		// Assert.
		foreach ( [ 'body', 'button' ] as $part ) {
			$this->assertStringContainsString( self::CLASS_PREFIX . "__{$part}--align--center", $html );
		}
	}

	public function test_styles__the_text_parts_follow_the_body_color() {
		// Arrange.
		$defaults = $this->get_registered_definition()['style']['defaults'];

		// Act & Assert.
		foreach ( [ 'label', 'title', 'text' ] as $part ) {
			$this->assertStringContainsString( 'color:inherit', $this->render_style( $part, $defaults[ $part ] ) );
		}
	}

	/**
	 * @dataProvider hovered_part_provider
	 */
	public function test_styles__move_the_hovered_part( string $part, string $expected_transform ) {
		// Arrange.
		$style = $this->get_registered_definition()['style']['defaults'][ $part ];

		// Act.
		$css = $this->render_style( $part, $style );

		// Assert.
		$this->assertStringContainsString( 'transition:all 400ms;', $css );
		$this->assertStringContainsString( ".{$part}." . Style_States::ROOT_HOVERED . "{transform:{$expected_transform}", $css );
	}

	public function hovered_part_provider(): array {
		return [
			'lift moves the card' => [ 'root', 'translate3d(0px, -8px, 0px)' ],
			'zoom scales the image' => [ 'image', 'scale3d(1.06, 1.06, 1)' ],
		];
	}

	private function get_registered_definition(): array {
		return Module::get_active_registry()->get( Card::ID );
	}

	private function create_instance(): array {
		return ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );
	}

	private function collect_parts( array $element ): array {
		$parts = [];

		Template_Parts::walk( $element, function ( array &$part_element, string $part ) use ( &$parts ) {
			$parts[] = $part;
		} );

		return $parts;
	}

	private function get_handler_settings( string $html ): array {
		preg_match( '/data-e-settings="([^"]*)"/', $html, $matches );

		return json_decode( html_entity_decode( $matches[1] ?? '' ), true ) ?? [];
	}

	private function render_style( string $part, array $style ): string {
		return Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( [
			[
				'id' => $part,
				'type' => 'class',
				'variants' => $style['variants'],
			],
		] );
	}

	private function render( array $element_data ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		ob_start();
		$element->print_element();

		return ob_get_clean();
	}
}
