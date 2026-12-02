<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( '__' ) ) {
	function __( $text, $domain = null ) {
		return $text;
	}
}

if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( $value ) {
		return is_string( $value ) ? trim( $value ) : $value;
	}
}

if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		private $code;
		private $message;

		public function __construct( $code = '', $message = '', $data = '' ) {
			$this->code = $code;
			$this->message = $message;
		}

		public function get_error_code() {
			return $this->code;
		}

		public function get_error_message() {
			return $this->message;
		}
	}
}

if ( ! class_exists( 'WP_Http' ) ) {
	class WP_Http {
		const BAD_REQUEST = 400;
	}
}

use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Resolvers_Registry;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Resolvers\Boolean_Plain_Resolver;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Resolvers\Number_Plain_Resolver;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Resolvers\Passthrough_Plain_Resolver;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Resolvers\Size_Plain_Resolver;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Resolvers\String_Plain_Resolver;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\Interactions\PlainResolvers\Code_Effect_Param_Plain_Resolver;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use PHPUnit\Framework\TestCase;

if ( ! function_exists( 'apply_filters' ) ) {
	function apply_filters( $tag, $value ) {
		return $value;
	}
}

class Test_Interactions_Applier extends TestCase {

	private function make_plain_values_resolver(): Plain_Values_Resolver {
		$registry = new Plain_Resolvers_Registry();
		$registry->register_fallback( new Passthrough_Plain_Resolver() );
		$registry->register( String_Prop_Type::get_key(), new String_Plain_Resolver() );
		$registry->register( Number_Prop_Type::get_key(), new Number_Plain_Resolver() );
		$registry->register( Boolean_Prop_Type::get_key(), new Boolean_Plain_Resolver() );
		$registry->register( Size_Prop_Type::get_key(), new Size_Plain_Resolver() );
		$registry->register( Code_Effect_Param_Prop_Type::get_key(), new Code_Effect_Param_Plain_Resolver() );

		return new Plain_Values_Resolver( $registry );
	}

	private function make_applier(): Interactions_Applier {
		return new Interactions_Applier( $this->make_plain_values_resolver() );
	}

	private function valid_interaction(): array {
		return [
			'trigger' => 'load',
			'animation' => [
				'effect' => 'fade',
				'type' => 'in',
				'direction' => '',
				'timing_config' => [
					'duration' => [ 'size' => 600, 'unit' => 'ms' ],
					'delay'    => [ 'size' => 0,   'unit' => 'ms' ],
				],
				'config' => [
					'easing' => 'easeIn',
				],
			],
			'breakpoints' => [
				'excluded' => [],
			],
		];
	}

	public function test_apply__empty_input_is_no_op() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [] );

		$this->assertNull( $result['error'] );
		$this->assertTrue( $result['warnings']->is_empty() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__unknown_config_id_is_skipped() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'missing' => [ $this->valid_interaction() ],
		] );

		$this->assertNull( $result['error'] );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__valid_item_writes_interactions_to_node() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'hero' => [ $this->valid_interaction() ],
		] );

		$this->assertNull( $result['error'] );
		$this->assertArrayHasKey( 'interactions', $index['hero'] );
		$this->assertSame( Interactions_Schema::get_interactions_schema()['version'], $index['hero']['interactions']['version'] );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );

		$item = $index['hero']['interactions']['items'][0];
		$this->assertSame( 'interaction-item', $item['$$type'] );
		$this->assertSame( 'load', $item['value']['trigger']['value'] );
		$this->assertSame( 'fade', $item['value']['animation']['value']['effect']['value'] );

		$duration = $item['value']['animation']['value']['timing_config']['value']['duration']['value'];
		$this->assertSame( 600, $duration['size'] );
		$this->assertSame( 'ms', $duration['unit'] );
	}

	public function test_apply__multiple_items_on_same_element_are_all_saved() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$scroll = $this->valid_interaction();
		$scroll['trigger'] = 'scrollIn';
		$scroll['animation']['effect'] = 'slide';
		$scroll['animation']['direction'] = 'bottom';
		$hover = [
			'trigger' => 'hover',
			'animation' => [
				'effect' => 'scale',
				'type' => 'in',
				'timing_config' => [
					'duration' => [ 'size' => 250, 'unit' => 'ms' ],
					'delay' => [ 'size' => 0, 'unit' => 'ms' ],
				],
				'config' => [
					'easing' => 'easeOut',
				],
			],
		];

		$result = $applier->apply( $index, [
			'hero' => [ $scroll, $hover ],
		] );

		$this->assertNull( $result['error'] );
		$this->assertCount( 2, $index['hero']['interactions']['items'] );
		$this->assertSame( 'scrollIn', $index['hero']['interactions']['items'][0]['value']['trigger']['value'] );
		$this->assertSame( 'hover', $index['hero']['interactions']['items'][1]['value']['trigger']['value'] );
	}

	public function test_apply__resolves_minimal_required_fields_only() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'hero' => [
				[
					'trigger' => 'load',
					'animation' => [
						'effect' => 'fade',
						'type' => 'in',
					],
				],
			],
		] );

		$this->assertNull( $result['error'] );
		$this->assertArrayHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__non_array_items_returns_warning() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'hero' => 'not-an-array',
		] );

		$warning = $result['warnings']->all()[0] ?? [];
		$this->assertNull( $result['error'] );
		$this->assertSame( 'interaction_invalid', $warning['code'] ?? null );
		$this->assertSame( 'hero', $warning['config_id'] ?? null );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__non_object_item_returns_warning() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'hero' => [ 'not-an-object' ],
		] );

		$warning = $result['warnings']->all()[0] ?? [];
		$this->assertNull( $result['error'] );
		$this->assertSame( 'interaction_invalid', $warning['code'] ?? null );
		$this->assertSame( 'hero', $warning['config_id'] ?? null );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__unresolvable_item_returns_warning() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$result = $applier->apply( $index, [
			'hero' => [
				[ 'unknown_field' => 'nope' ],
			],
		] );

		$warning = $result['warnings']->all()[0] ?? [];
		$this->assertNull( $result['error'] );
		$this->assertSame( 'interaction_invalid', $warning['code'] ?? null );
		$this->assertSame( 'hero', $warning['config_id'] ?? null );
		$this->assertStringContainsString( 'elementor://interactions/schema', $warning['message'] ?? '' );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__empty_items_array_clears_interactions_on_node() {
		$applier = $this->make_applier();
		$index = [
			'hero' => [
				'widgetType' => 'e-heading',
				'interactions' => [
					'items' => [ [ 'existing' => 'item' ] ],
					'version' => 'old',
				],
			],
		];

		$result = $applier->apply( $index, [ 'hero' => [] ] );

		$this->assertNull( $result['error'] );
		$this->assertSame( [], $index['hero']['interactions']['items'] );
		$this->assertSame( Interactions_Schema::get_interactions_schema()['version'], $index['hero']['interactions']['version'] );
	}

	public function test_apply__excluded_breakpoints_are_resolved() {
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		$item = $this->valid_interaction();
		$item['breakpoints']['excluded'] = [ 'mobile', 'tablet' ];

		$result = $applier->apply( $index, [ 'hero' => [ $item ] ] );

		$this->assertNull( $result['error'] );
		$breakpoints = $index['hero']['interactions']['items'][0]['value']['breakpoints']['value'];
		$excluded = $breakpoints['excluded']['value'];
		$this->assertCount( 2, $excluded );
	}

	public function test_apply__resolves_a_plain_code_effect_into_a_valid_typed_tree() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->valid_interaction();
		$interaction['animation']['effect'] = 'code';
		$interaction['animation']['code_effect'] = [
			'selected' => 0,
			'options' => [
				[
					'name' => 'Spring scale',
					'fx_version' => 1,
					'code' => '({ element, params, fx }) => { fx.animate( element, { scale: params.scale } ); }',
					'params' => [
						[ 'key' => 'scale', 'label' => 'Scale', 'control' => 'slider', 'value' => 1.2, 'default' => 1.1, 'min' => 1, 'max' => 2, 'step' => 0.05 ],
						[ 'key' => 'tint', 'label' => 'Tint', 'control' => 'color', 'value' => '#ff0000' ],
					],
				],
			],
		];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertTrue( $result['warnings']->is_empty() );

		$code_effect = $index['hero']['interactions']['items'][0]['value']['animation']['value']['code_effect'];
		$option = $code_effect['value']['options']['value'][0]['value'];
		$params = $option['params']['value'];

		$this->assertSame( 0, $code_effect['value']['selected']['value'] );
		$this->assertSame( 'code', $option['code']['$$type'] );
		$this->assertSame( 1.2, $params[0]['value']['value']['value'] );
		$this->assertSame( 'color', $params[1]['value']['value']['$$type'] );
	}
}
