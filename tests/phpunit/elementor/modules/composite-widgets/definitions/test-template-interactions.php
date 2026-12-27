<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Interactions\Validation;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../../interactions/utils.php';

class Test_Template_Interactions extends Elementor_Test_Base {
	use \Interactions_Utils;

	const ICON_BUTTON_PATH = __DIR__ . '/../fixtures/icon-button.json';
	const LABEL_PATH = 'template.elements.1';
	const LABEL_INDEX = 1;
	const STORED_INTERACTION_ID = '12-abc-1';
	const OLD_SCHEMA_VERSION = 0;
	const ITEM_COUNT = 4;
	const REPEATER_ID = 'items';

	private Widget_Definition_Validator $validator;

	public function setUp(): void {
		parent::setUp();

		$this->validator = Widget_Definition_Validator::make();
	}

	public function test_builders__add_plain_interactions_to_the_node() {
		// Arrange.
		$items = [ $this->fade_in() ];

		// Act.
		$element = Element_Builder::make( 'e-flexbox' )->part( 'root' )->interactions( $items )->build();
		$widget = Widget_Builder::make( 'e-heading' )->part( 'title' )->interactions( $items )->build();
		$plain_widget = Widget_Builder::make( 'e-heading' )->part( 'title' )->build();

		// Assert.
		$this->assertSame( $items, $element['interactions'] );
		$this->assertSame( $items, $widget['interactions'] );
		$this->assertArrayNotHasKey( 'interactions', $plain_widget );
	}

	public function test_validate__resolves_plain_items_to_a_stored_envelope() {
		// Arrange.
		$definition = $this->with_label_interactions( [ $this->fade_in() ] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$interactions = $result->unwrap()['template']['elements'][ self::LABEL_INDEX ]['interactions'];

		$this->assertSame( '', $result->errors()->to_string() );
		$this->assertSame( Interactions_Schema::get_interactions_schema()['version'], $interactions['version'] );
		$this->assertCount( 1, $interactions['items'] );
		$this->assertSame( 'interaction-item', $interactions['items'][0]['$$type'] );
		$this->assertSame( 'load', $interactions['items'][0]['value']['trigger']['value'] );
	}

	public function test_validate__rejects_an_unresolvable_item_at_its_path() {
		// Arrange.
		$definition = $this->with_label_interactions( [ $this->fade_in(), 'not-an-item' ] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.interactions.1', Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
	}

	public function test_validate__rejects_an_item_the_page_save_would_drop() {
		// Arrange.
		$item = $this->fade_in();
		unset( $item['animation']['timing_config'] );
		$definition = $this->with_label_interactions( [ $item ] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.interactions.0', Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
	}

	public function test_validate__rejects_more_items_than_a_page_save_allows() {
		// Arrange.
		$items = array_fill( 0, Validation::MAX_NUMBER_OF_INTERACTIONS + 1, $this->fade_in() );
		$definition = $this->with_label_interactions( $items );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.interactions', Definition_Error_Codes::TEMPLATE_INTERACTIONS_TOO_MANY );
	}

	public function test_validate__accepts_a_stored_envelope() {
		// Arrange.
		$stored = $this->validator->validate( $this->with_label_interactions( [ $this->fade_in() ] ) )->unwrap();
		$envelope = $stored['template']['elements'][ self::LABEL_INDEX ]['interactions'];
		$envelope['items'][0]['value']['interaction_id'] = [
			'$$type' => 'string',
			'value' => '12-abc-1',
		];
		$definition = $this->with_label_interactions( $envelope );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
		$this->assertSame( $envelope, $result->unwrap()['template']['elements'][ self::LABEL_INDEX ]['interactions'] );
	}

	public function test_validate__gives_a_stored_envelope_the_current_schema_version() {
		// Arrange.
		$envelope = $this->stored_envelope( self::STORED_INTERACTION_ID );
		$envelope['version'] = self::OLD_SCHEMA_VERSION;
		$definition = $this->with_label_interactions( $envelope );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assertSame( '', $result->errors()->to_string() );
		$this->assertSame(
			Interactions_Schema::get_interactions_schema()['version'],
			$result->unwrap()['template']['elements'][ self::LABEL_INDEX ]['interactions']['version']
		);
	}

	public function test_insert__gives_every_copy_and_repeater_item_its_own_interaction_ids() {
		// Arrange.
		$definition = Composite_Widgets_Registry_Factory::repeater_definition();
		$items = &$definition['template']['elements'][0]['elements'];

		foreach ( array_keys( $items ) as $index ) {
			$items[ $index ]['elements'][0]['interactions'] = $this->stored_envelope( self::STORED_INTERACTION_ID );
		}

		unset( $items );

		$registered = $this->validator->validate( $definition )->unwrap();
		$factory = new Widget_Instance_Factory();
		$item_counts = [ self::REPEATER_ID => self::ITEM_COUNT ];

		// Act.
		$copies = [ $factory->create( $registered, $item_counts ), $factory->create( $registered, $item_counts ) ];

		// Assert.
		$ids = array_merge( ...array_map( [ $this, 'collect_interaction_ids' ], $copies ) );

		$this->assertCount( self::ITEM_COUNT * count( $copies ), $ids );
		$this->assertSame( $ids, array_unique( $ids ) );
		$this->assertNotContains( self::STORED_INTERACTION_ID, $ids );
	}

	public function test_validate__rejects_an_invalid_envelope_item() {
		// Arrange.
		$definition = $this->with_label_interactions( [
			'version' => Interactions_Schema::get_interactions_schema()['version'],
			'items' => [ [ '$$type' => 'interaction-item', 'value' => [] ] ],
		] );

		// Act.
		$result = $this->validator->validate( $definition );

		// Assert.
		$this->assert_has_error( $result, self::LABEL_PATH . '.interactions.items.0', Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
	}

	public function test_resolve__drops_a_code_effect_while_the_experiment_is_off() {
		// Arrange.
		$template_interactions = new Template_Interactions( new Interactions_Applier( null, fn () => false, null, fn () => true ) );
		$code_item = $this->fade_in();
		$code_item['animation']['effect'] = 'code';
		$definition = $this->with_label_interactions( [ $code_item ] );
		$errors = Parse_Errors::make();

		// Act.
		$resolved = $template_interactions->resolve( $definition, $errors );

		// Assert.
		$this->assertTrue( $errors->is_empty() );
		$this->assertArrayNotHasKey( 'interactions', $resolved['template']['elements'][ self::LABEL_INDEX ] );
	}

	public function test_insert__two_copies_save_with_their_own_interaction_ids() {
		// Arrange.
		$this->act_as_admin();
		$definition = $this->with_label_interactions( [ $this->fade_in() ] );
		// The e-svg default URL fails validation where assets are served from file://.
		$definition['template']['elements'][0]['widgetType'] = 'e-heading';
		$registered = $this->validator->validate( $definition )->unwrap();
		$factory = new Widget_Instance_Factory();
		$post = $this->factory()->create_and_get_custom_post( [] );
		$document = Plugin::$instance->documents->get( $post->ID );

		// Act.
		$document->save( [ 'elements' => [ $factory->create( $registered ), $factory->create( $registered ) ] ] );

		// Assert.
		$saved = Plugin::$instance->documents->get( $post->ID, false )->get_elements_data();
		$ids = array_map( fn ( array $root ) => $this->get_label_interaction_id( $root ), $saved );

		$this->assertCount( 2, array_filter( $ids ) );
		$this->assertNotSame( $ids[0], $ids[1] );
	}

	/**
	 * A stored envelope as a site widget brings it from a page: resolved items that keep their page ids.
	 */
	private function stored_envelope( string $interaction_id ): array {
		$node = [];
		$index = [ 'node' => &$node ];

		( new Interactions_Applier() )->apply( $index, [ 'node' => [ $this->fade_in() ] ] );

		$node['interactions']['items'][0]['value']['interaction_id'] = [
			'$$type' => 'string',
			'value' => $interaction_id,
		];

		return $node['interactions'];
	}

	/**
	 * @return string[]
	 */
	private function collect_interaction_ids( array $element ): array {
		$ids = array_map(
			fn ( array $item ) => $item['value']['interaction_id']['value'] ?? null,
			$element['interactions']['items'] ?? []
		);

		return array_merge( $ids, ...array_map( [ $this, 'collect_interaction_ids' ], $element['elements'] ?? [] ) );
	}

	private function get_label_interaction_id( array $root ): ?string {
		$interactions = $root['elements'][ self::LABEL_INDEX ]['interactions'] ?? [];
		$interactions = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		return $interactions['items'][0]['value']['interaction_id']['value'] ?? null;
	}

	public function test_inline_code__replaces_code_refs_in_the_template_children_and_prototypes() {
		// Arrange.
		$code = '({ element }) => { element.hidden = false; }';
		$definition = [
			'template' => $this->with_code_effect_node( 'root', $code, [ $this->with_code_effect_node( 'child', $code ) ] ),
			'general' => [
				[
					'repeater' => 'items',
					'container' => 'list',
					'item' => 'entry',
					'prototype' => $this->with_code_effect_node( 'prototype', $code ),
				],
			],
		];
		$stored = [ 'template' => $this->store_code( $definition['template'] ) ];
		$stored['general'] = [ array_merge( $definition['general'][0], [ 'prototype' => $this->store_code( $definition['general'][0]['prototype'] ) ] ) ];
		$this->assertSame( 'code-ref', $this->get_option_code( $stored['template'] )['$$type'] );

		// Act.
		$result = Template_Interactions::make()->inline_code( $stored );

		// Assert.
		$this->assertSame( $code, $this->get_option_code( $result['template'] )['value'] );
		$this->assertSame( $code, $this->get_option_code( $result['template']['elements'][0] )['value'] );
		$this->assertSame( $code, $this->get_option_code( $result['general'][0]['prototype'] )['value'] );
	}

	public function test_inline_code__keeps_inline_code_and_definitions_without_interactions() {
		// Arrange.
		$code = '({ element }) => { element.id; }';
		$inline = [ 'template' => $this->with_code_effect_node( 'root', $code ) ];
		$plain = [ 'template' => [ 'id' => 'root', 'elType' => 'e-flexbox', 'elements' => [] ] ];

		// Act.
		$inline_result = Template_Interactions::make()->inline_code( $inline );
		$plain_result = Template_Interactions::make()->inline_code( $plain );

		// Assert.
		$this->assertSame( $inline, $inline_result );
		$this->assertSame( $plain, $plain_result );
	}

	private function with_code_effect_node( string $id, string $code, array $children = [] ): array {
		$option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] );
		$item = $this->create_interaction_item( "{$id}-interaction", [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => [
				'$$type' => 'animation-preset-props',
				'value' => [
					'effect' => [ '$$type' => 'string', 'value' => 'code' ],
					'code_effect' => $this->create_code_effect( [ $option ], 0 ),
				],
			],
		] );

		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'interactions' => $this->create_interactions_list_array( [ $item ] ),
			'elements' => $children,
		];
	}

	private function store_code( array $node ): array {
		return Code_Effect_Code_Refs::store_in_elements( [ $node ] )[0];
	}

	private function get_option_code( array $node ): array {
		return $node['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code'];
	}

	private function fade_in(): array {
		return [
			'trigger' => 'load',
			'animation' => [
				'effect' => 'fade',
				'type' => 'in',
				'direction' => '',
				'timing_config' => [
					'duration' => [
						'size' => Presets::DEFAULT_DURATION,
						'unit' => Size_Constants::UNIT_MILLI_SECOND,
					],
					'delay' => [
						'size' => Presets::DEFAULT_DELAY,
						'unit' => Size_Constants::UNIT_MILLI_SECOND,
					],
				],
				'config' => [ 'easing' => 'easeIn' ],
			],
		];
	}

	private function with_label_interactions( array $interactions ): array {
		$definition = wp_json_file_decode( self::ICON_BUTTON_PATH, [ 'associative' => true ] );
		$definition['template']['elements'][ self::LABEL_INDEX ]['interactions'] = $interactions;

		return $definition;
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
}
