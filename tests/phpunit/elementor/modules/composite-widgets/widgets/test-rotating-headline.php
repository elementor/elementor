<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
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
		$this->assertSame( [ 'Layout', 'Look', 'Motion', 'Quick access' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame(
			[ 'layout', 'align', 'size', 'highlight', 'animation' ],
			array_column( array_merge( ...array_column( array_slice( $definition['style']['sections'], 0, 3 ), 'fields' ) ), 'id' )
		);
		$this->assertContains(
			[
				'label' => 'Highlight color',
				'style_prop' => 'color',
				'targets' => [ 'words' ],
			],
			$definition['style']['sections'][3]['fields']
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
				'level' => Rotating_Headline::DEFAULT_LEVEL,
				'start_word' => Rotating_Headline::DEFAULT_START_WORD,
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

	public function test_render__the_server_marks_the_start_word_as_current() {
		// Act.
		$default_html = $this->render( $this->create_instance() );
		$html = $this->render( $this->with_start_word( 2 ) );
		$past_the_end_html = $this->render( $this->with_start_word( 99 ) );

		// Assert.
		$this->assertSame( [ 'Word 1' ], $this->get_current_words( $default_html ) );
		$this->assertSame( [ 'Word 2' ], $this->get_current_words( $html ) );
		$this->assertSame( [ 'Word 3' ], $this->get_current_words( $past_the_end_html ) );
	}

	public function test_registry__motion_lists_every_motion_setting_starting_with_the_start_word() {
		// Arrange.
		$general = $this->get_registered_definition()['general'];

		// Act.
		$motion = current( array_filter( $general, fn ( array $entry ) => 'Motion' === ( $entry['section'] ?? null ) ) );

		// Assert.
		$this->assertSame(
			[ 'start_word', 'interval', 'speed', 'loop', 'cursor', 'pause_on_hover' ],
			array_map( fn ( array $field ) => $field['target']['setting'], $motion['fields'] )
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
			'loop' => Boolean_Prop_Type::generate( false ),
		];

		// Act.
		$settings = $this->get_handler_settings( $this->render( $instance ) );

		// Assert.
		$this->assertFalse( $settings['loop'] );
		$this->assertTrue( $settings['pause_on_hover'] );
	}

	public function test_render__the_root_is_a_heading_when_the_frontend_scripts_are_not_registered() {
		// Act: as in a REST response or a feed, where `wp_enqueue_scripts` never runs.
		$html = $this->render( $this->create_instance() );

		// Assert.
		$this->assertStringContainsString( 'role="heading" aria-level="2"', $html );
	}

	public function test_render__the_root_is_a_heading_of_the_chosen_level() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = [
			'level' => String_Prop_Type::generate( 'h3' ),
		];

		// Act.
		$default_html = $this->render( $this->create_instance() );
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringContainsString( 'role="heading" aria-level="2"', $default_html );
		$this->assertStringContainsString( 'role="heading" aria-level="3"', $html );
		$this->assertSame( 1, substr_count( $html, 'role="heading"' ) );
		$this->assertStringNotContainsString( 'aria-hidden', $html );
	}

	public function test_render__the_root_is_no_heading_when_the_level_says_so() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = [
			'level' => String_Prop_Type::generate( Rotating_Headline::NO_HEADING ),
		];

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringNotContainsString( 'role=', $html );
		$this->assertStringNotContainsString( 'aria-level', $html );
	}

	public function test_add_heading_role__keeps_a_role_the_site_set_and_leaves_other_elements_alone() {
		// Arrange.
		$handler_settings = [
			'handler' => Rotating_Headline::ID,
			'values' => [ 'level' => 'h2' ],
		];

		// Act.
		$own_role = Rotating_Headline::add_heading_role( [
			'attributes' => 'role="banner"',
			'handler_settings' => $handler_settings,
		] );
		$other_widget = Rotating_Headline::add_heading_role( [
			'attributes' => '',
			'handler_settings' => [ 'handler' => 'elementor/core/icon-button' ] + $handler_settings,
		] );
		$not_a_root = Rotating_Headline::add_heading_role( [ 'attributes' => '' ] );

		// Assert.
		$this->assertSame( 'role="banner"', $own_role['attributes'] );
		$this->assertSame( '', $other_widget['attributes'] );
		$this->assertSame( '', $not_a_root['attributes'] );
	}

	public function test_render__each_option_marks_the_parts_it_styles() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget']['values']['presets']['layout'] = 'own_line_longest';
		$instance['widget']['values']['presets']['animation'] = 'type';

		// Act.
		$html = $this->render( $instance );

		// Assert: the handler knows to type by this class name.
		$this->assertStringContainsString( self::CLASS_PREFIX . '__word--animation--type', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__words--layout--own_line_longest', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__word--layout--own_line_longest', $html );
		$this->assertStringContainsString( self::CLASS_PREFIX . '__before--layout--own_line_longest', $html );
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
		$this->assertStringContainsString( 'position:absolute;', $css );
		$this->assertStringContainsString( 'pointer-events:none;', $css );
		$this->assertStringContainsString( '.word.' . Style_States::CURRENT . '{position:relative;opacity:100%;pointer-events:auto;}', $css );
		$this->assertStringContainsString( '.word.' . Style_States::LEAVING . '{position:relative;}', $css );
	}

	public function test_styles__an_animation_moves_on_the_showing_and_leaving_states_only() {
		// Arrange.
		$style = $this->get_preset_option_style( 'animation', 'slide_up', 'word' );

		// Act.
		$css = $this->render_style( 'word', $style );

		// Assert.
		$transition = 'transition:all var(--e-rotating-headline-speed, 0.5s);';

		$this->assertStringContainsString( '.word{opacity:0%;transform:translate3d(0px, 100%, 0px);}', $css );
		$this->assertStringContainsString( '.word.' . Style_States::CURRENT . '{opacity:100%;transform:translate3d(0px, 0%, 0px);' . $transition . '}', $css );
		$this->assertStringContainsString( '.word.' . Style_States::LEAVING . '{opacity:0%;transform:translate3d(0px, -100%, 0px);' . $transition . '}', $css );
	}

	public function test_styles__a_slide_clips_the_words_only_while_they_change() {
		// Arrange.
		$style = $this->get_preset_option_style( 'animation', 'slide_down', 'words' );

		// Act.
		$css = $this->render_style( 'words', $style );

		// Assert.
		$this->assertStringContainsString( '.words.' . Style_States::PLAYING . '{clip-path:inset(-0.05em -100vw 0 -100vw);}', $css );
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

	private function with_start_word( int $position ): array {
		$instance = $this->create_instance();
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = [
			'start_word' => Number_Prop_Type::generate( $position ),
		];

		return $instance;
	}

	/**
	 * @return string[] The text of each word printed with the current state.
	 */
	private function get_current_words( string $html ): array {
		preg_match_all( '/<span[^>]*class="[^"]*\b' . preg_quote( Style_States::CURRENT, '/' ) . '\b[^"]*"[^>]*>([^<]*)<\/span>/', $html, $matches );

		return $matches[1];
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
