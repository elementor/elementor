<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Attributes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Key_Value_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Config_Parser;
use Elementor\Modules\CompositeWidgets\Widgets\Animated_Stat\Animated_Stat;
use Elementor\Modules\CompositeWidgets\Widgets\Animated_Stat\Animated_Stat_Number;
use Elementor\Element_Base;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Animated_Stat extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_core_animated-stat';
	const NUMBERS_FIXTURE = __DIR__ . '/../../../../../fixtures/animated-stat-numbers.json';

	private int $initial_ob_level = 0;

	public function set_up() {
		parent::set_up();

		$this->initial_ob_level = ob_get_level();
	}

	public function test_registry__registers_the_stat_with_its_sections_presets_and_quick_edits() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( [ 'Content', 'Motion' ], array_column( $definition['general'], 'section' ) );
		$this->assertSame( [ 'Layout', 'Look', 'Quick access' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame(
			[ 'layout', 'align', 'look' ],
			array_column( array_merge( ...array_column( array_slice( $definition['style']['sections'], 0, 2 ), 'fields' ) ), 'id' )
		);
		$this->assertSame(
			[ 'Number size', 'Number color', 'Number gap', 'Caption size', 'Caption color' ],
			array_column( $definition['style']['sections'][2]['fields'], 'label' )
		);
	}

	public function test_registry__content_lists_the_parts_and_the_number_settings() {
		// Arrange.
		$content = $this->get_registered_definition()['general'][0]['fields'];

		// Act.
		$targets = array_map( fn ( array $field ) => $field['target']['part'] ?? $field['target']['setting'], $content );
		$removable = array_map( fn ( array $field ) => $field['target']['part'], array_filter( $content, fn ( array $field ) => $field['removable'] ?? false ) );

		// Assert.
		$this->assertSame( [ 'start', 'end', 'prefix', 'suffix', 'caption', 'separator' ], $targets );
		$this->assertSame( [ 'prefix', 'suffix', 'caption' ], array_values( $removable ) );
	}

	public function test_registry__the_separator_options_are_named_without_an_example() {
		// Arrange.
		$controls = json_decode( wp_json_encode( $this->get_registered_definition()['settings']['controls'] ), true );

		// Act.
		$separator = array_values( array_filter( $controls, fn ( array $control ) => 'separator' === $control['value']['bind'] ) )[0];

		// Assert.
		$this->assertSame(
			[ 'Comma', 'Period', 'Space', 'Apostrophe', 'None' ],
			array_column( $separator['value']['props']['options'], 'label' )
		);
	}

	public function test_registry__motion_lists_every_motion_setting() {
		// Act.
		$motion = $this->get_registered_definition()['general'][1]['fields'];

		// Assert.
		$this->assertSame(
			[ 'duration', 'delay' ],
			array_map( fn ( array $field ) => $field['target']['setting'], $motion )
		);
	}

	public function test_definition__is_valid_and_has_no_custom_css() {
		// Act.
		$result = Widget_Definition_Validator::make()->validate( Animated_Stat::definition()->build() );

		// Assert.
		$this->assertTrue( $result->is_valid(), wp_json_encode( $result->errors()->all() ) );
		$this->assertStringNotContainsString( 'custom_css', wp_json_encode( $this->get_registered_definition()['style'] ) );
	}

	public function test_definition__text_parts_take_the_row_and_look_color_over_the_site_paragraph_color() {
		// Act.
		$defaults = $this->get_registered_definition()['style']['defaults'];

		// Assert.
		foreach ( [ 'prefix', 'number', 'suffix', 'caption' ] as $part ) {
			$this->assertSame(
				[ '$$type' => 'color', 'value' => 'inherit' ],
				$defaults[ $part ]['variants'][0]['props']['color'] ?? null,
				$part
			);
		}
	}

	public function test_definition__the_row_lays_its_parts_side_by_side_on_one_baseline() {
		// Act.
		$defaults = $this->get_registered_definition()['style']['defaults'];

		// Assert.
		$row = $defaults['row']['variants'][0]['props'];

		$this->assertSame( 'flex', $row['display']['value'] );
		$this->assertSame( 'row', $row['flex-direction']['value'] );
		$this->assertSame( 'wrap', $row['flex-wrap']['value'] );
		$this->assertSame( 0, $row['gap']['value']['size'] );

		foreach ( [ 'prefix', 'number', 'suffix' ] as $part ) {
			$this->assertSame( 'baseline', $defaults[ $part ]['variants'][0]['props']['align-self']['value'], $part );
		}

		// The number is a container, which is otherwise as wide as the row and keeps a minimum width.
		foreach ( [ 'width', 'min-width' ] as $prop ) {
			$this->assertSame( 'auto', $defaults['number']['variants'][0]['props'][ $prop ]['value']['unit'], $prop );
		}
	}

	public function test_definition__interactions_can_target_the_row_number_and_caption_and_listen_to_the_count() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame(
			[ 'row', 'number', 'caption' ],
			array_column( array_column( $definition['interactions']['sections'][0]['fields'], 'target' ), 'part' )
		);
		$this->assertSame(
			[
				[ 'name' => Animated_Stat::EVENT_COUNT_START, 'part' => 'root', 'label' => 'Count starts' ],
				[ 'name' => Animated_Stat::EVENT_COUNT_END, 'part' => 'root', 'label' => 'Count ends' ],
			],
			$definition['events']
		);
	}

	public function test_definition__an_empty_caption_is_hidden() {
		// Act.
		$caption = $this->get_registered_definition()['style']['defaults']['caption'];

		// Assert.
		$empty_variant = current( array_filter( $caption['variants'], fn ( array $variant ) => Style_States::EMPTY === $variant['meta']['state'] ) );

		$this->assertSame( [ 'display' => [ '$$type' => 'string', 'value' => 'none' ] ], $empty_variant['props'] ?? null );
	}

	public function test_create__the_prefix_starts_removed() {
		// Arrange.
		$template = $this->get_registered_definition()['template'];
		$removed_in_template = [];

		Template_Parts::walk( $template, function ( array &$part_element, string $part ) use ( &$removed_in_template ) {
			$removed_in_template[ $part ] = $part_element[ Widget_Markers::REMOVED_KEY ] ?? false;
		} );

		// Act.
		$instance = $this->create_instance();
		$parts = [];

		Template_Parts::walk( $instance, function ( array &$part_element, string $part ) use ( &$parts ) {
			$parts[] = $part;
		} );

		// Assert.
		$this->assertTrue( $removed_in_template['prefix'] );
		$this->assertSame( [ 'root', 'row', 'number', 'suffix', 'caption' ], $parts );
	}

	public function test_create__the_number_is_an_empty_container_the_widget_fills() {
		// Arrange.
		$instance = $this->create_instance();
		$number = null;

		// Act.
		Template_Parts::walk( $instance, function ( array &$part_element, string $part ) use ( &$number ) {
			if ( 'number' === $part ) {
				$number = $part_element;
			}
		} );

		// Assert.
		$this->assertSame( 'e-div-block', $number['elType'] );
		$this->assertEmpty( $number['elements'] ?? [] );
		$this->assertArrayNotHasKey( 'paragraph', $number['settings'] ?? [] );
	}

	public function test_render__a_new_copy_renders_its_parts_and_handler_settings() {
		// Act.
		$html = $this->render( $this->create_instance() );
		$decoded = html_entity_decode( $html );

		// Assert.
		$this->assertStringContainsString( 'data-e-handler="' . Animated_Stat::ID . '"', $decoded );

		foreach ( [ 'row', 'number', 'suffix', 'caption' ] as $part ) {
			$this->assertStringContainsString( 'data-e-part="' . $part . '"', $decoded );
		}

		$this->assertStringNotContainsString( 'data-e-part="prefix"', $decoded );
		$this->assertMatchesRegularExpression( '/data-e-part="number">12,500<\/div>/', $html );
		$this->assertStringContainsString( '>+</span>', $html );
		$this->assertStringContainsString( '>Happy customers</p>', $html );
		$this->assertEquals(
			[
				'start' => 0,
				'end' => Animated_Stat::DEFAULT_END,
				'separator' => Animated_Stat_Number::DEFAULT_SEPARATOR,
				'duration' => [
					'size' => Animated_Stat::DEFAULT_DURATION_SECONDS,
					'unit' => 's',
				],
				'delay' => [
					'size' => 0,
					'unit' => 's',
				],
			],
			$this->get_handler_settings( $html )
		);
	}

	public function test_render__the_server_prints_the_end_number_with_the_chosen_separator() {
		// Act.
		$html = $this->render( $this->with_config( [
			'end' => Number_Prop_Type::generate( 1250000 ),
			'separator' => String_Prop_Type::generate( 'period' ),
		] ) );

		// Assert.
		$this->assertStringContainsString( '>1.250.000</div>', $html );
	}

	public function test_render__the_number_has_the_decimal_places_of_the_start_or_end_number() {
		// Act.
		$html = $this->render( $this->with_config( [
			'start' => Number_Prop_Type::generate( 2.25 ),
			'end' => Number_Prop_Type::generate( 10 ),
		] ) );

		// Assert.
		$this->assertStringContainsString( '>10.00</div>', $html );
	}

	public function test_render__the_row_reads_left_to_right_unless_a_right_to_left_word_is_in_it() {
		// Act.
		$default_html = $this->render( $this->create_instance() );
		$hebrew_html = $this->render( $this->with_config(
			[ 'end' => Number_Prop_Type::generate( -18 ) ],
			[ 'suffix' => ' מעלות' ]
		) );

		// Assert.
		$this->assertSame( 'ltr', $this->get_row_dir( $default_html ) );
		$this->assertSame( 'rtl', $this->get_row_dir( $hebrew_html ) );
		$this->assertStringContainsString( ">\u{200E}-18</div>", $hebrew_html );
	}

	public function test_save__keeps_the_decimal_places_of_the_numbers() {
		// Arrange.
		$native_widgets = Native_Widgets::make( [ Animated_Stat::class ] );
		$parser = new Widget_Config_Parser( $native_widgets );

		// Act.
		$parsed = $parser->parse_config( $native_widgets->get_settings_schema( Animated_Stat::ID ), [
			'start' => Number_Prop_Type::generate( 2.25 ),
			'end' => Number_Prop_Type::generate( 4.95 ),
		] );

		// Assert.
		$this->assertSame( 2.25, $parsed['start']['value'] );
		$this->assertSame( 4.95, $parsed['end']['value'] );
	}

	public function test_render__the_row_prints_one_dir_of_its_own() {
		// Arrange.
		$instance = $this->create_instance();

		Template_Parts::walk( $instance, function ( array &$part_element, string $part ) {
			if ( 'row' === $part ) {
				$part_element['settings']['attributes'] = Attributes_Prop_Type::generate( [
					Key_Value_Prop_Type::generate( [
						'key' => String_Prop_Type::generate( 'dir' ),
						'value' => String_Prop_Type::generate( 'rtl' ),
					] ),
				] );
			}
		} );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		preg_match( '/<[^>]*\b' . preg_quote( self::CLASS_PREFIX . '__row', '/' ) . '\b[^>]*>/', $html, $row_tag );

		$this->assertSame( 1, preg_match_all( '/\sdir=/', $row_tag[0] ) );
		$this->assertSame( 'ltr', $this->get_row_dir( $html ) );
	}

	public function test_render__a_part_that_leaves_a_buffer_open_prints_as_it_is() {
		// Arrange.
		$part = $this->createMock( Element_Base::class );
		$part->method( 'get_id' )->willReturn( 'number-part' );
		$pending = new \ReflectionProperty( Animated_Stat::class, 'pending' );
		$pending->setAccessible( true );
		$pending->setValue( null, [ 'number-part' => [ 'part' => 'number', 'is_rtl' => false, 'text' => '12,500' ] ] );

		// Act.
		Animated_Stat::hold_part( $part );
		echo '<div data-e-part="number"></div>';
		ob_start();
		Animated_Stat::print_part( $part );
		$inner = ob_get_clean();
		$held = ob_get_clean();

		// Assert.
		$this->assertSame( '', $inner );
		$this->assertSame( '<div data-e-part="number"></div>', $held );
		$this->assertSame( [], $pending->getValue() );
		$this->assertSame( 0, ob_get_level() - $this->initial_ob_level );
	}

	public function test_render__an_emptied_caption_has_nothing_inside_so_it_matches_empty() {
		// Act.
		$html = $this->render( $this->with_text( [ 'caption' => '' ] ) );

		// Assert.
		$this->assertMatchesRegularExpression( '/<p [^>]*data-e-part="caption"[^>]*><\/p>/', $html );
	}

	public function test_render__the_number_is_printed_when_the_frontend_scripts_are_not_registered() {
		// Act: as in a REST response or a feed, where `wp_enqueue_scripts` never runs.
		$html = $this->render( $this->create_instance() );

		// Assert.
		$this->assertStringContainsString( '>12,500</div>', $html );
		$this->assertSame( 'ltr', $this->get_row_dir( $html ) );
	}

	public function test_render__an_end_number_that_is_not_a_number_prints_as_the_handler_reads_it() {
		// Act.
		$html = $this->render( $this->with_config( [ 'end' => String_Prop_Type::generate( 'soon' ) ] ) );

		// Assert.
		$this->assertNull( $this->get_handler_settings( $html )['end'] );
		$this->assertStringContainsString( '>0</div>', $html );
	}

	public function test_render__each_copy_formats_with_its_own_settings() {
		// Act.
		$first = $this->render( $this->with_config( [ 'separator' => String_Prop_Type::generate( 'period' ) ] ) );
		$second = $this->render( $this->create_instance() );

		// Assert.
		$this->assertStringContainsString( '>12.500</div>', $first );
		$this->assertStringContainsString( '>12,500</div>', $second );
	}

	/**
	 * @dataProvider number_cases_provider
	 */
	public function test_number__writes_the_end_number_like_the_handler( $start, $end, string $separator, bool $rtl, int $places, string $expected ) {
		// Act.
		$decimal_places = Animated_Stat_Number::places_for( $start, $end );

		// Assert.
		$this->assertSame( $places, $decimal_places );
		$this->assertSame( $expected, Animated_Stat_Number::format( $end, $decimal_places, Animated_Stat_Number::separator_for( $separator ), $rtl ) );
	}

	/**
	 * @dataProvider number_formats_provider
	 */
	public function test_number__writes_a_passing_value_like_the_handler( $start, $end, string $separator, bool $rtl, $value, string $expected ) {
		// Act & Assert.
		$this->assertSame(
			$expected,
			Animated_Stat_Number::format( $value, Animated_Stat_Number::places_for( $start, $end ), Animated_Stat_Number::separator_for( $separator ), $rtl )
		);
	}

	/**
	 * @dataProvider number_settings_provider
	 */
	public function test_number__reads_a_setting_like_the_handler( $value, $expected ) {
		// Act & Assert.
		$this->assertSame( $expected, Animated_Stat_Number::to_number( $value, 7 ) );
	}

	public function number_cases_provider(): array {
		return $this->fixture_rows( 'cases', [ 'start', 'end', 'separator', 'rtl', 'places', 'expected' ] );
	}

	public function number_formats_provider(): array {
		return $this->fixture_rows( 'formats', [ 'start', 'end', 'separator', 'rtl', 'value', 'expected' ] );
	}

	public function number_settings_provider(): array {
		return $this->fixture_rows( 'numbers', [ 'value', 'expected' ] );
	}

	private function fixture_rows( string $group, array $keys ): array {
		$fixture = json_decode( file_get_contents( self::NUMBERS_FIXTURE ), true );
		$rows = [];

		foreach ( $fixture[ $group ] as $case ) {
			$rows[ $case['name'] ] = array_map( fn ( string $key ) => $case[ $key ], $keys );
		}

		return $rows;
	}

	private function get_registered_definition(): array {
		return Module::get_active_registry()->get( Animated_Stat::ID );
	}

	private function create_instance(): array {
		return ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );
	}

	/**
	 * @param array<string, string> $text_by_part
	 */
	private function with_text( array $text_by_part ): array {
		$instance = $this->create_instance();

		Template_Parts::walk( $instance, function ( array &$part_element, string $part ) use ( $text_by_part ) {
			if ( array_key_exists( $part, $text_by_part ) ) {
				$part_element['settings']['paragraph']['value'] = $text_by_part[ $part ];
				unset( $part_element[ Widget_Markers::REMOVED_KEY ] );
			}
		} );

		return $instance;
	}

	/**
	 * @param array<string, array> $config        Settings, as stored.
	 * @param array<string, string> $text_by_part
	 */
	private function with_config( array $config, array $text_by_part = [] ): array {
		$instance = $this->with_text( $text_by_part );
		$instance['widget'][ Widget_Markers::CONFIG_KEY ] = $config;

		return $instance;
	}

	private function get_handler_settings( string $html ): array {
		preg_match( '/data-e-settings="([^"]*)"/', $html, $matches );

		return json_decode( html_entity_decode( $matches[1] ?? '' ), true ) ?? [];
	}

	private function get_row_dir( string $html ): ?string {
		preg_match( '/<[^>]*\b' . preg_quote( self::CLASS_PREFIX . '__row', '/' ) . '\b[^>]*>/', $html, $matches );
		preg_match( '/\sdir="([^"]*)"/', $matches[0] ?? '', $dir );

		return $dir[1] ?? null;
	}

	private function render( array $element_data ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		ob_start();
		$element->print_element();

		return ob_get_clean();
	}
}
