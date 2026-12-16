<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Interactions;

use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Interactions\Definition_Code_Effects;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';

class Test_Definition_Code_Effects extends Elementor_Test_Base {
	const CODED_WIDGET_ID = 'test/coded-card';
	const CODE = '( { element, fx } ) => fx.animate( element, { opacity: [ 0, 1 ] } )';
	const OTHER_CODE = '( { element, fx } ) => fx.animate( element, { opacity: [ 1, 0 ] } )';
	const TITLE_INDEX = 0;
	const SELECTED_OPTION = 0;

	private Widgets_Definitions_Registry $registry;
	private Definition_Code_Effects $listener;

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin_or_network_admin();
		$this->registry = Composite_Widgets_Registry_Factory::make();
		$this->registry->register( $this->coded_definition() );
		$this->listener = new Definition_Code_Effects( fn () => $this->registry );
	}

	public function tearDown(): void {
		remove_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, [ $this->listener, 'add_to' ] );

		parent::tearDown();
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
		add_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, [ $this->listener, 'add_to' ], 10, 2 );
	}

	/**
	 * A plain editor save: nothing here runs inside `Code_Effect_Authoring::run()`.
	 */
	private function save_copy_with_title_code( string $code ): array {
		$copy = ( new Widget_Instance_Factory() )->create( $this->registry->get( self::CODED_WIDGET_ID ) );
		$copy['elements'][ self::TITLE_INDEX ]['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'] = $code;

		$post = $this->factory()->create_and_get_custom_post( [] );
		Plugin::$instance->documents->get( $post->ID )->save( [ 'elements' => [ $copy ] ] );

		return Plugin::$instance->documents->get( $post->ID, false )->get_elements_data()[0];
	}

	private function get_title_code( array $root ): array {
		$interactions = $root['elements'][ self::TITLE_INDEX ]['interactions'] ?? [];
		$interactions = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		return array_map(
			fn ( array $item ) => $item['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'],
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
