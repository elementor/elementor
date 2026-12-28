<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! function_exists( 'wp_is_numeric_array' ) ) {
	function wp_is_numeric_array( $data ) {
		return is_array( $data ) && array_keys( $data ) === array_filter( array_keys( $data ), 'is_int' );
	}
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
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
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

	private function make_applier( bool $is_code_interactions_active = true, ?Closure $get_item_warnings = null, bool $can_author_code_effects = true ): Interactions_Applier {
		return new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => $is_code_interactions_active,
			$get_item_warnings,
			fn() => $can_author_code_effects
		);
	}

	private function stored_emitter_and_listener_tree( string $event ): array {
		$stored_item = fn( array $animation ) => [ 'items' => [ [ 'value' => [ 'animation' => [ 'value' => $animation ] ] ] ] ];

		return [
			[
				'id' => 'hero',
				'elements' => [],
				'interactions' => $stored_item( [
					'effect' => [ 'value' => 'code' ],
					'fires_event' => [ '$$type' => 'string', 'value' => $event ],
				] ),
			],
			[
				'id' => 'card',
				'elements' => [],
				'interactions' => $stored_item( [
					'event' => [ '$$type' => 'string', 'value' => $event ],
				] ),
			],
		];
	}

	private function emitter_interaction( string $event ): array {
		$interaction = $this->code_effect_interaction( [ [ 'name' => 'Emit', 'code' => 'emit();' ] ] );
		$interaction['animation']['fires_event'] = $event;

		return $interaction;
	}

	private function listener_interaction( string $event ): array {
		$interaction = $this->code_effect_interaction( [ [ 'name' => 'Listen', 'code' => 'fx.animate( element, { opacity: 1 } );' ] ] );
		$interaction['trigger'] = 'event';
		$interaction['animation']['event'] = $event;

		return $interaction;
	}

	private function code_effect_interaction( array $options, int $selected = 0 ): array {
		$interaction = $this->valid_interaction();
		$interaction['animation']['effect'] = 'code';
		$interaction['animation']['code_effect'] = [
			'selected' => $selected,
			'options' => $options,
		];

		return $interaction;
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

	public function test_apply__rejects_an_item_without_timing_config() {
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
		$this->assertSame( [ 'interaction_invalid' ], $result['warnings']->codes() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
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

	public function test_apply__code_effect_is_rejected_while_the_experiment_is_inactive() {
		// Arrange.
		$applier = $this->make_applier( false );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ [ 'name' => 'Short', 'code' => 'fx.animate( element, { opacity: 1 } );' ] ] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$warnings = $result['warnings']->all();
		$this->assertCount( 1, $warnings );
		$this->assertSame( 'code_effect_experiment_inactive', $warnings[0]['code'] ?? null );
		$this->assertSame( 'hero', $warnings[0]['config_id'] ?? null );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__code_effect_is_saved_while_the_experiment_is_active() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ [ 'name' => 'Short', 'code' => 'fx.animate( element, { opacity: 1 } );' ] ] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
	}

	public function test_apply__other_effects_are_saved_while_the_experiment_is_inactive() {
		// Arrange.
		$applier = $this->make_applier( false );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->valid_interaction() ] ] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
	}

	public function test_apply__too_long_code_returns_code_too_long_warning() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [
			[ 'name' => 'Short', 'code' => 'fx.animate( element, { opacity: 1 } );' ],
			[ 'name' => 'Long', 'code' => str_repeat( 'a', Code_Prop_Type::MAX_LENGTH + 1 ) ],
		], 1 );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$warnings = $result['warnings']->all();
		$this->assertNull( $result['error'] );
		$this->assertSame( 'code_effect_code_too_long', $warnings[0]['code'] ?? null );
		$this->assertSame( 'hero', $warnings[0]['config_id'] ?? null );
		$this->assertStringContainsString( 'option(s) 1 ', $warnings[0]['message'] ?? '' );
		$this->assertStringContainsString( (string) Code_Prop_Type::MAX_LENGTH, $warnings[0]['message'] ?? '' );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__too_long_code_still_reports_the_item_as_unresolved() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [
			[ 'name' => 'Long', 'code' => str_repeat( 'a', Code_Prop_Type::MAX_LENGTH + 1 ) ],
		], 5 );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$codes = array_column( $result['warnings']->all(), 'code' );
		$this->assertSame( [ 'code_effect_selected_out_of_range', 'code_effect_code_too_long', 'interaction_invalid' ], $codes );
	}

	public function test_apply__multibyte_code_at_the_character_limit_is_saved() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [
			[ 'name' => 'Multibyte', 'code' => str_repeat( 'א', Code_Prop_Type::MAX_LENGTH ) ],
		] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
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
						[ 'key' => 'scale', 'label' => 'Scale', 'control' => 'size', 'value' => 1.2, 'default' => 1.1, 'min' => 1, 'max' => 2, 'step' => 0.05, 'units' => [ 'px' ] ],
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
		$this->assertSame( [ 'size' => 1.2, 'unit' => 'px' ], $params[0]['value']['value']['value'] );
		$this->assertSame( 'color', $params[1]['value']['value']['$$type'] );
	}

	public function test_apply__warns_when_a_code_effect_param_value_does_not_fit_its_control() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [
			[
				'name' => 'Spring scale',
				'fx_version' => 1,
				'code' => '({ element, params, fx }) => { fx.animate( element, { scale: params.scale } ); }',
				'params' => [
					[ 'key' => 'scale', 'label' => 'Scale', 'control' => 'size', 'value' => 'abc' ],
				],
			],
		] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( [ 'interaction_invalid' ], $result['warnings']->codes() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__points_an_off_list_number_param_to_the_size_control() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [
			[
				'name' => 'Fade',
				'fx_version' => 1,
				'code' => '({ element, params, fx }) => { fx.animate( element, { opacity: 1 }, { duration: params.DURATION } ); }',
				'params' => [
					[ 'key' => 'DURATION', 'label' => 'Duration', 'control' => 'number', 'value' => 2 ],
				],
			],
		] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( [ 'code_effect_param_unsupported_control', 'interaction_invalid' ], $result['warnings']->codes() );
		$this->assertStringNotContainsString( '"number"', $result['warnings']->all()[0]['message'] );
	}

	public function test_apply__listener_without_a_fired_event_returns_not_fired_warning() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->listener_interaction( 'ready' ) ] ] );

		// Assert.
		$warnings = $result['warnings']->all();
		$this->assertCount( 1, $warnings );
		$this->assertSame( 'interaction_event_not_fired', $warnings[0]['code'] ?? null );
		$this->assertSame( 'hero', $warnings[0]['config_id'] ?? null );
		$this->assertStringContainsString( '"ready"', $warnings[0]['message'] ?? '' );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__event_trigger_without_an_event_name_is_invalid() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->listener_interaction( 'ready' );
		unset( $interaction['animation']['event'] );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( [ 'interaction_invalid' ], $result['warnings']->codes() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__rejected_listener_keeps_its_sibling_items() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->valid_interaction(), $this->listener_interaction( 'ready' ) ] ] );

		// Assert.
		$this->assertSame( [ 'interaction_event_not_fired' ], $result['warnings']->codes() );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
	}

	public function test_apply__listener_is_quiet_when_the_event_is_fired_in_the_same_call() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ], 'card' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [
			'hero' => [ $this->emitter_interaction( 'ready' ) ],
			'card' => [ $this->listener_interaction( 'ready' ) ],
		] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
	}

	public function test_apply__listener_is_quiet_when_the_event_is_fired_in_the_stored_document() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'card' => [ 'widgetType' => 'e-heading' ] ];
		$document_tree = [ [
			'id' => 'hero',
			'elements' => [],
			'interactions' => [ 'items' => [ [ 'value' => [ 'animation' => [ 'value' => [
				'effect' => [ 'value' => 'code' ],
				'fires_event' => [ '$$type' => 'string', 'value' => 'ready' ],
			] ] ] ] ] ],
		] ];

		// Act.
		$result = $applier->apply( $index, [ 'card' => [ $this->listener_interaction( 'ready' ) ] ], $document_tree );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
	}

	public function test_apply__new_emitter_does_not_count_without_unfiltered_html() {
		// Arrange.
		$applier = $this->make_applier( true, null, false );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ], 'card' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [
			'hero' => [ $this->emitter_interaction( 'ready' ) ],
			'card' => [ $this->listener_interaction( 'ready' ) ],
		] );

		// Assert.
		$this->assertContains( 'interaction_event_not_fired', $result['warnings']->codes() );
		$this->assertArrayNotHasKey( 'interactions', $index['card'] );
	}

	public function test_apply__stored_emitter_still_counts_without_unfiltered_html() {
		// Arrange.
		$applier = $this->make_applier( true, null, false );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ], 'card' => [ 'widgetType' => 'e-heading' ] ];
		$emitter = $this->emitter_interaction( 'ready' );
		$emitter['interaction_id'] = 'stored-emitter';
		$document_tree = [ [
			'id' => 'hero',
			'elements' => [],
			'interactions' => [ 'items' => [ [ 'value' => [
				'interaction_id' => [ '$$type' => 'string', 'value' => 'stored-emitter' ],
				'animation' => [ 'value' => [
					'effect' => [ 'value' => 'code' ],
					'fires_event' => [ '$$type' => 'string', 'value' => 'ready' ],
				] ],
			] ] ] ],
		] ];

		// Act.
		$result = $applier->apply( $index, [
			'hero' => [ $emitter ],
			'card' => [ $this->listener_interaction( 'ready' ) ],
		], $document_tree );

		// Assert.
		$this->assertNotContains( 'interaction_event_not_fired', $result['warnings']->codes() );
		$this->assertArrayHasKey( 'interactions', $index['card'] );
	}

	public function test_apply__stored_emitter_replaced_in_this_call_no_longer_counts() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ], 'card' => [ 'widgetType' => 'e-heading' ] ];
		$document_tree = [ [
			'id' => 'hero',
			'elements' => [],
			'interactions' => [ 'items' => [ [ 'value' => [ 'animation' => [ 'value' => [
				'effect' => [ 'value' => 'code' ],
				'fires_event' => [ '$$type' => 'string', 'value' => 'ready' ],
			] ] ] ] ] ],
		] ];

		// Act.
		$result = $applier->apply( $index, [
			'hero' => [ $this->valid_interaction() ],
			'card' => [ $this->listener_interaction( 'ready' ) ],
		], $document_tree );

		// Assert.
		$codes = array_column( $result['warnings']->all(), 'code' );
		$this->assertSame( [ 'interaction_event_not_fired' ], $codes );
		$this->assertArrayNotHasKey( 'interactions', $index['card'] );
	}

	public function test_apply__dropping_a_fired_event_that_stored_listeners_use_returns_orphaned_warning() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->valid_interaction() ] ], $this->stored_emitter_and_listener_tree( 'ready' ) );

		// Assert.
		$warnings = $result['warnings']->all();
		$this->assertCount( 1, $warnings );
		$this->assertSame( 'interaction_event_orphaned', $warnings[0]['code'] ?? null );
		$this->assertStringContainsString( '"ready"', $warnings[0]['message'] ?? '' );
	}

	public function test_apply__refiring_the_event_that_stored_listeners_use_is_quiet() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->emitter_interaction( 'ready' ) ] ], $this->stored_emitter_and_listener_tree( 'ready' ) );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
	}

	public function test_apply__item_warnings_filter_results_are_added_per_resolved_item() {
		// Arrange.
		$received = [];
		$applier = $this->make_applier( true, function ( array $plain_item, array $resolved, $item_index, string $config_id ) use ( &$received ) {
			$received = compact( 'item_index', 'config_id' );

			return [ [ 'code' => 'custom_warning', 'message' => 'Custom message' ] ];
		} );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->valid_interaction() ] ] );

		// Assert.
		$warnings = $result['warnings']->all();
		$this->assertSame( [ 'item_index' => 0, 'config_id' => 'hero' ], $received );
		$this->assertSame( 'custom_warning', $warnings[0]['code'] ?? null );
		$this->assertSame( 'hero', $warnings[0]['config_id'] ?? null );
	}

	public function test_apply__listener_is_quiet_when_the_event_is_fired_by_a_descendant_of_the_updated_element() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'wrap' => [ 'widgetType' => 'e-div-block' ] ];
		$document_tree = [ [
			'id' => 'wrap',
			'interactions' => [],
			'elements' => $this->stored_emitter_and_listener_tree( 'ready' ),
		] ];

		// Act.
		$result = $applier->apply( $index, [ 'wrap' => [ $this->listener_interaction( 'ready' ) ] ], $document_tree );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
	}

	public function test_warn_about_removed_element__returns_orphaned_warning_when_the_only_emitter_is_in_the_removed_subtree() {
		// Arrange.
		$applier = $this->make_applier();
		$tree = $this->stored_emitter_and_listener_tree( 'ready' );
		$removed_element = [ 'id' => 'wrap', 'elements' => [ $tree[0] ] ];

		// Act.
		$warnings = $applier->warn_about_removed_element( $removed_element, $tree )->all();

		// Assert.
		$this->assertCount( 1, $warnings );
		$this->assertSame( 'interaction_event_orphaned', $warnings[0]['code'] ?? null );
	}

	public function test_warn_about_removed_element__is_quiet_when_the_listeners_are_removed_too() {
		// Arrange.
		$applier = $this->make_applier();
		$tree = $this->stored_emitter_and_listener_tree( 'ready' );
		$removed_element = [ 'id' => 'wrap', 'elements' => $tree ];

		// Act.
		$warnings = $applier->warn_about_removed_element( $removed_element, $tree );

		// Assert.
		$this->assertTrue( $warnings->is_empty() );
	}

	public function test_apply__names_the_config_field_that_is_out_of_range() {
		// Arrange.
		$applier = $this->make_applier();
		$cases = [ 'start' => -10, 'end' => 120 ];

		foreach ( $cases as $field => $size ) {
			$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
			$interaction = $this->valid_interaction();
			$interaction['trigger'] = 'scrollOn';
			$interaction['animation']['config'][ $field ] = [ 'size' => $size, 'unit' => '%' ];

			// Act.
			$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );
			$warnings = $result['warnings']->all();

			// Assert.
			$this->assertSame( [ 'interaction_invalid' ], $result['warnings']->codes(), $field );
			$this->assertStringContainsString( 'animation.config.' . $field, $warnings[0]['message'], $field );
			$this->assertStringContainsString( 'between 0 and 100', $warnings[0]['message'], $field );
			$this->assertArrayNotHasKey( 'interactions', $index['hero'], $field );
		}
	}

	public function test_apply__accepts_config_start_and_end_inside_the_range() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->valid_interaction();
		$interaction['animation']['config']['start'] = [ 'size' => 0, 'unit' => '%' ];
		$interaction['animation']['config']['end'] = [ 'size' => 100, 'unit' => '%' ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
	}

	public function test_apply__warns_when_the_save_rules_would_drop_the_item() {
		// Arrange.
		$applier = $this->make_applier();
		$cases = [
			'trigger' => [ 'trigger' => 'nope' ],
			'direction' => [ 'direction' => 'sideways' ],
		];

		foreach ( $cases as $case => $override ) {
			$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
			$interaction = $this->valid_interaction();
			$interaction['trigger'] = $override['trigger'] ?? $interaction['trigger'];
			$interaction['animation']['direction'] = $override['direction'] ?? $interaction['animation']['direction'];

			// Act.
			$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

			// Assert.
			$this->assertSame( [ 'interaction_invalid' ], $result['warnings']->codes(), $case );
			$this->assertArrayNotHasKey( 'interactions', $index['hero'], $case );
		}
	}

	public function test_apply__warns_about_ignored_fields_and_still_saves_the_item() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->valid_interaction();
		$interaction['animation']['start'] = [ 'size' => 50, 'unit' => '%' ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );
		$warnings = $result['warnings']->all();

		// Assert.
		$this->assertSame( [ 'interaction_field_ignored' ], $result['warnings']->codes() );
		$this->assertStringContainsString( 'animation.start', $warnings[0]['message'] );
		$this->assertCount( 1, $index['hero']['interactions']['items'] );
	}

	public function test_apply__valid_interaction_reports_no_ignored_fields() {
		// Arrange.
		$applier = $this->make_applier();
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->valid_interaction() ] ] );

		// Assert.
		$this->assertTrue( $result['warnings']->is_empty() );
	}
}
