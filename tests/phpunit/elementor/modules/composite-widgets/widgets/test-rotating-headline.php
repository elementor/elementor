<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\AtomicWidgets\Styles\Styles_Renderer;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline\Rotating_Headline;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Rotating_Headline extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_core_rotating-headline';

	public function test_registry__registers_the_headline_with_its_sections_presets_and_quick_edits() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( [ 'Content', null, 'Motion' ], array_map( fn ( $entry ) => $entry['section'] ?? null, $definition['general'] ) );
		$this->assertSame( [ 'Layout', 'Look', 'Quick access' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame(
			[ 'layout', 'space', 'align', 'size', 'highlight' ],
			array_column( array_merge( ...array_column( array_slice( $definition['style']['sections'], 0, 2 ), 'fields' ) ), 'id' )
		);
		$this->assertContains(
			[
				'label' => 'Highlight color',
				'style_prop' => 'color',
				'targets' => [ 'words' ],
			],
			$definition['style']['sections'][2]['fields']
		);
	}

	public function test_registry__the_words_are_a_list_of_one_to_eight() {
		// Act.
		$repeater = $this->get_registered_definition()['general'][1];

		// Assert.
		$this->assertSame( 'words', $repeater['repeater'] );
		$this->assertSame( 'words', $repeater['container'] );
		$this->assertSame( 'word', $repeater['item'] );
		$this->assertSame( Rotating_Headline::MIN_WORDS, $repeater['min'] );
		$this->assertSame( Rotating_Headline::MAX_WORDS, $repeater['max'] );
		$this->assertSame( 'word', $repeater['prototype']['part'] );
	}

	public function test_definition__has_no_custom_css() {
		// Act.
		$style = wp_json_encode( $this->get_registered_definition()['style'] );

		// Assert.
		$this->assertStringNotContainsString( 'custom_css', $style );
	}

	public function test_render__a_new_copy_renders_its_words_and_handler_settings() {
		// Arrange.
		$instance = $this->create_instance();

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__root', $html );

		foreach ( [ 'Before', 'Word 1', 'Word 2', 'Word 3', 'After' ] as $text ) {
			$this->assertStringContainsString( ">{$text}</span>", $html );
		}

		$this->assertStringContainsString( 'data-e-handler="' . Rotating_Headline::ID . '"', html_entity_decode( $html ) );
		$this->assertEquals(
			[
				'animation' => Rotating_Headline::ANIMATION_SLIDE_UP,
				'interval' => [
					'size' => Rotating_Headline::DEFAULT_INTERVAL_SECONDS,
					'unit' => 's',
				],
				'speed' => [
					'size' => Rotating_Headline::DEFAULT_SPEED_SECONDS,
					'unit' => 's',
				],
				'loop' => true,
				'cursor' => true,
				'pause_on_hover' => true,
			],
			$this->get_handler_settings( $html )
		);
	}

	public function test_create__a_new_copy_has_no_interaction() {
		// Act.
		$instance = $this->create_instance();

		// Assert.
		$this->assertEmpty( $instance['interactions']['items'] ?? [] );
	}

	public function test_render__chosen_motion_settings_reach_the_handler() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = [
			'animation' => String_Prop_Type::generate( Rotating_Headline::ANIMATION_TYPE ),
			'loop' => Boolean_Prop_Type::generate( false ),
		];

		// Act.
		$settings = $this->get_handler_settings( $this->render( $instance ) );

		// Assert.
		$this->assertSame( Rotating_Headline::ANIMATION_TYPE, $settings['animation'] );
		$this->assertFalse( $settings['loop'] );
		$this->assertTrue( $settings['pause_on_hover'] );
	}

	public function test_render__the_longest_word_option_marks_the_words_for_the_handler() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget']['values']['presets']['space'] = 'longest';

		// Act.
		$html = $this->render( $instance );

		// Assert: the handler reads this class name.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__words--space--longest', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__word--space--longest', $html );
	}

	public function test_styles__the_words_share_one_cell_and_only_the_current_one_shows() {
		// Arrange.
		$style = $this->get_registered_definition()['style']['defaults']['word'];

		// Act.
		$css = $this->render_style( 'word', $style );

		// Assert.
		$this->assertStringContainsString( 'grid-column:1;', $css );
		$this->assertStringContainsString( 'grid-row:1;', $css );
		$this->assertStringContainsString( 'opacity:0%;', $css );
		$this->assertStringContainsString( '.word.' . Style_States::CURRENT . '{opacity:100%;}', $css );
	}

	public function test_styles__the_underline_draws_only_the_bottom_border() {
		// Arrange.
		$style = $this->get_preset_option_style( 'highlight', 'underline', 'words' );

		// Act.
		$css = $this->render_style( 'words', $style );

		// Assert.
		$this->assertStringContainsString( 'border-style:solid;', $css );
		$this->assertStringContainsString( 'border-block-start-width:0px;border-block-end-width:0.07em;', $css );
		$this->assertStringContainsString( 'border-inline-start-width:0px;border-inline-end-width:0px;', $css );
	}

	private function get_preset_option_style( string $preset_id, string $option_id, string $part ): array {
		foreach ( $this->get_registered_definition()['style']['sections'] as $section ) {
			foreach ( $section['fields'] as $field ) {
				if ( ( $field['id'] ?? null ) !== $preset_id ) {
					continue;
				}

				foreach ( $field['options'] as $option ) {
					if ( $option['id'] === $option_id ) {
						return $option['styles'][ $part ];
					}
				}
			}
		}

		$this->fail( "No {$preset_id} option {$option_id} styles the {$part} part." );
	}

	private function get_registered_definition(): array {
		return Module::get_active_registry()->get( Rotating_Headline::ID );
	}

	private function create_instance(): array {
		return ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );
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
