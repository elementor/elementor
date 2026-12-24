<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Interactions;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Interactions\Definition_Code_Effects;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Definition_Code_Effects extends Elementor_Test_Base {
	const CODED_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'coded-card';
	const CODE = '( { element, fx } ) => fx.animate( element, { opacity: [ 0, 1 ] } )';
	const UNREGISTERED_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'not-registered';
	const OTHER_CODE = '( { element, fx } ) => fx.animate( element, { opacity: [ 1, 0 ] } )';
	const TITLE_INDEX = 0;
	const SELECTED_OPTION = 0;

	private Widgets_Definitions_Registry $registry;
	private Definition_Code_Effects $listener;

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();
		$this->deny_unfiltered_html();
		$this->remove_rest_meta_sanitizers();
		$this->registry = Composite_Widgets_Registry_Factory::make();
		$this->registry->register( $this->coded_definition() );
		$this->listener = new Definition_Code_Effects( fn () => $this->registry );
	}

	public function tearDown(): void {
		remove_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, [ $this->listener, 'add_to' ] );

		parent::tearDown();
	}

	public function test_save__drops_a_definition_code_effect_when_the_copy_has_no_widget_marker() {
		// Arrange.
		$this->add_listener();

		// Act.
		$saved = $this->save_copy_with_title_code( self::CODE, function ( array $copy ) {
			unset( $copy[ Widget_Markers::WIDGET_KEY ] );

			return $copy;
		} );

		// Assert.
		$this->assertSame( [], $this->get_title_code( $saved ) );
	}

	public function test_save__drops_a_definition_code_effect_when_the_marker_names_an_unregistered_widget() {
		// Arrange.
		$this->add_listener();

		// Act.
		$saved = $this->save_copy_with_title_code( self::CODE, function ( array $copy ) {
			$copy[ Widget_Markers::WIDGET_KEY ]['id'] = self::UNREGISTERED_WIDGET_ID;

			return $copy;
		} );

		// Assert.
		$this->assertSame( [], $this->get_title_code( $saved ) );
	}

	public function test_save__keeps_the_definition_code_when_the_interaction_id_matches_a_trusted_key() {
		// Arrange.
		$this->add_listener();

		// Act.
		$saved = $this->save_copy_with_title_code( self::OTHER_CODE, function ( array $copy ) {
			$copy['elements'][ self::TITLE_INDEX ]['interactions']['items'][0]['value']['interaction_id'] = [
				'$$type' => 'string',
				'value' => self::CODED_WIDGET_ID . '#0',
			];

			return $copy;
		} );

		// Assert.
		$this->assertSame( [ self::CODE ], $this->get_title_code( $saved ) );
	}

	public function test_save__drops_a_copy_default_code_effect_without_the_listener() {
		// Act.
		$saved = $this->save_copy_with_title_code( self::CODE );

		// Assert.
		$this->assertSame( [], $this->get_title_code( $saved ) );
	}

	public function test_save__keeps_a_copy_default_code_effect_with_the_listener() {
		// Arrange.
		$this->add_listener();

		// Act.
		$saved = $this->save_copy_with_title_code( self::CODE );

		// Assert.
		$this->assertSame( [ self::CODE ], $this->get_title_code( $saved ) );
	}

	public function test_save__drops_a_code_effect_whose_code_is_not_the_definition_code() {
		// Arrange.
		$this->add_listener();

		// Act.
		$saved = $this->save_copy_with_title_code( self::OTHER_CODE );

		// Assert.
		$this->assertSame( [], $this->get_title_code( $saved ) );
	}

	private function add_listener(): void {
		$this->listener->register_hooks();
	}

	private function deny_unfiltered_html(): void {
		add_filter( 'map_meta_cap', fn ( $caps, $cap ) => 'unfiltered_html' === $cap ? [ 'do_not_allow' ] : $caps, 10, 2 );
	}

	/**
	 * This covers the editor save (admin-ajax), where the REST meta sanitizer never runs.
	 */
	private function remove_rest_meta_sanitizers(): void {
		foreach ( get_post_types_by_support( 'elementor' ) as $post_type ) {
			remove_all_filters( "sanitize_post_meta__elementor_data_for_{$post_type}" );
		}
	}

	/**
	 * A plain editor save: nothing here runs inside `Code_Effect_Authoring::run()`.
	 */
	private function save_copy_with_title_code( string $code, ?callable $customize = null ): array {
		$copy = ( new Widget_Instance_Factory() )->create( $this->registry->get( self::CODED_WIDGET_ID ) );
		$copy['elements'][ self::TITLE_INDEX ]['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'] = $code;
		$copy = $customize ? $customize( $copy ) : $copy;

		$post = $this->factory()->create_and_get_custom_post( [] );
		Plugin::$instance->documents->get( $post->ID )->save( [ 'elements' => [ $copy ] ] );

		return Plugin::$instance->documents->get( $post->ID, false )->get_elements_data()[0];
	}

	private function get_title_code( array $root ): array {
		$interactions = $root['elements'][ self::TITLE_INDEX ]['interactions'] ?? [];
		$interactions = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		return array_map(
			fn ( array $item ) => Code_Effect_Source_Store::get( $item['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'] ),
			$interactions['items'] ?? []
		);
	}

	private function coded_definition(): array {
		$definition = Composite_Widgets_Registry_Factory::definition( self::CODED_WIDGET_ID );
		$definition['template']['elements'][ self::TITLE_INDEX ]['interactions'] = $this->resolve( [ $this->code_effect_item() ] );

		return $definition;
	}

	/**
	 * Resolved with the code interactions experiment treated as on, the stored shape a definition holds.
	 */
	private function resolve( array $items ): array {
		$node = [];
		$index = [ 'node' => &$node ];

		( new Interactions_Applier( null, fn () => true, null, fn () => true ) )->apply( $index, [ 'node' => $items ] );

		return $node['interactions'];
	}

	private function code_effect_item(): array {
		$time = fn ( int $milliseconds ) => [
			'size' => $milliseconds,
			'unit' => Size_Constants::UNIT_MILLI_SECOND,
		];

		return [
			'trigger' => 'click',
			'animation' => [
				'effect' => Presets::CODE_EFFECT,
				'type' => 'in',
				'timing_config' => [
					'duration' => $time( Presets::DEFAULT_DURATION ),
					'delay' => $time( Presets::DEFAULT_DELAY ),
				],
				'code_effect' => [
					'selected' => self::SELECTED_OPTION,
					'options' => [
						[
							'name' => 'Fade',
							'code' => self::CODE,
						],
					],
				],
			],
		];
	}
}
