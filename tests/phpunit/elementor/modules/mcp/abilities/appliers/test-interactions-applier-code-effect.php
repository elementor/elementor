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
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\Interactions\PlainResolvers\Code_Effect_Param_Plain_Resolver;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use PHPUnit\Framework\TestCase;

class Test_Interactions_Applier_Code_Effect extends TestCase {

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

	private function make_applier(
		bool $is_code_interactions_active = true,
		array $stored_code_effects = [],
		bool $can_author_code_effects = true,
		?Closure $get_item_warnings = null
	): Interactions_Applier {
		return new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => $is_code_interactions_active,
			$get_item_warnings ?? fn() => [],
			fn() => $can_author_code_effects,
			$stored_code_effects,
			fn( array $plain_item ) => $plain_item
		);
	}

	private function code_option( string $name ): array {
		return [
			'name' => $name,
			'code' => 'fx.animate( element, { opacity: 1 } );',
		];
	}

	private function code_effect_interaction( array $options, ?int $selected = null, ?string $interaction_id = null ): array {
		$code_effect = [ 'options' => $options ];

		if ( null !== $selected ) {
			$code_effect['selected'] = $selected;
		}

		$item = [
			'trigger' => 'load',
			'animation' => [
				'effect' => Presets::CODE_EFFECT,
				'code_effect' => $code_effect,
			],
			'breakpoints' => [
				'excluded' => [],
			],
		];

		if ( null !== $interaction_id ) {
			$item['interaction_id'] = $interaction_id;
		}

		return $item;
	}

	private function stored_code_effect_item( string $interaction_id, int $selected, array $option_names ): array {
		$options = [];

		foreach ( $option_names as $name ) {
			$options[] = [
				'$$type' => 'code-effect-option',
				'value' => [
					'name' => [
						'$$type' => 'string',
						'value' => $name,
					],
					'code' => [
						'$$type' => 'code',
						'value' => 'fx.animate( element, { opacity: 1 } );',
					],
				],
			];
		}

		return [
			'$$type' => 'interaction-item',
			'value' => [
				'interaction_id' => [
					'$$type' => 'string',
					'value' => $interaction_id,
				],
				'trigger' => [
					'$$type' => 'string',
					'value' => 'load',
				],
				'animation' => [
					'$$type' => 'animation-preset-props',
					'value' => [
						'effect' => [
							'$$type' => 'string',
							'value' => Presets::CODE_EFFECT,
						],
						'type' => [
							'$$type' => 'string',
							'value' => 'in',
						],
						'direction' => [
							'$$type' => 'string',
							'value' => '',
						],
						'timing_config' => [
							'$$type' => 'interaction-timing-config',
							'value' => [
								'duration' => [
									'$$type' => 'size',
									'value' => [
										'size' => Presets::DEFAULT_DURATION,
										'unit' => Size_Constants::UNIT_MILLI_SECOND,
									],
								],
								'delay' => [
									'$$type' => 'size',
									'value' => [
										'size' => Presets::DEFAULT_DELAY,
										'unit' => Size_Constants::UNIT_MILLI_SECOND,
									],
								],
							],
						],
						'config' => [
							'$$type' => 'animation-config',
							'value' => [
								'easing' => [
									'$$type' => 'string',
									'value' => 'easeIn',
								],
								'replay' => [
									'$$type' => 'boolean',
									'value' => false,
								],
							],
						],
						'code_effect' => [
							'$$type' => 'code-effect',
							'value' => [
								'selected' => [
									'$$type' => 'number',
									'value' => $selected,
								],
								'options' => [
									'$$type' => 'code-effect-options',
									'value' => $options,
								],
							],
						],
					],
				],
			],
		];
	}

	private function apply(
		array $interaction,
		array $stored_code_effects = [],
		bool $can_author_code_effects = true,
		?Closure $get_item_warnings = null
	): array {
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$result = $this->make_applier( true, $stored_code_effects, $can_author_code_effects, $get_item_warnings )->apply(
			$index,
			[ 'hero' => [ $interaction ] ]
		);

		return [ $index, $result['warnings']->all(), array_column( $result['warnings']->all(), 'code' ) ];
	}

	private function selected_index( array $index ): int {
		return $index['hero']['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['selected']['value'];
	}

	public function test_apply__plain_item_filter_runs_before_validation_and_warnings() {
		// Arrange.
		$converted_code = 'fx.animate( element, { opacity: 0.5 } );';
		$seen_by_warnings = [];
		$filter = function ( array $plain_item ) use ( $converted_code ) {
			$plain_item['animation']['code_effect']['options'][0]['code'] = $converted_code;

			return $plain_item;
		};
		$collect_warnings = function ( array $plain_item ) use ( &$seen_by_warnings ) {
			$seen_by_warnings[] = $plain_item['animation']['code_effect']['options'][0]['code'];

			return [];
		};
		$applier = new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => true,
			$collect_warnings,
			fn() => true,
			[],
			$filter
		);
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$applier->apply( $index, [ 'hero' => [ $this->code_effect_interaction( [ $this->code_option( 'First' ) ] ) ] ] );

		// Assert.
		$saved_code = $index['hero']['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'];
		$this->assertSame( $converted_code, $saved_code );
		$this->assertSame( [ $converted_code ], $seen_by_warnings );
	}

	private function make_applier_with_filter( ?Closure $filter ): Interactions_Applier {
		return new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => true,
			fn() => [],
			fn() => true,
			[ 'int-keep' => $this->stored_code_effect_item( 'int-keep', 1, [ 'Alpha', 'Beta' ] ) ],
			$filter
		);
	}

	public function test_apply__plain_item_filter_receives_the_stored_item() {
		// Arrange.
		$received = [];
		$applier = $this->make_applier_with_filter( function ( array $plain_item, int $item_index, string $config_id, $warnings, ?array $stored_item ) use ( &$received ) {
			$received[] = $stored_item;

			return $plain_item;
		} );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'First' ) ], 0, 'int-keep' );

		// Act.
		$applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( [ $this->stored_code_effect_item( 'int-keep', 1, [ 'Alpha', 'Beta' ] ) ], $received );
	}

	public function test_apply__plain_item_filter_returning_null_rejects_the_item_without_a_count_warning() {
		// Arrange.
		$applier = $this->make_applier_with_filter( fn() => null );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->code_effect_interaction( [ $this->code_option( 'First' ) ] ) ] ] );

		// Assert.
		$this->assertSame( [], $result['warnings']->all() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__plain_item_filter_returning_null_keeps_the_stored_item() {
		// Arrange.
		$applier = $this->make_applier_with_filter( fn() => null );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'First' ) ], null, 'int-keep' );

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertNotContains( 'code_effect_options_count', array_column( $result['warnings']->all(), 'code' ) );
		$this->assertSame(
			[ $this->stored_code_effect_item( 'int-keep', 1, [ 'Alpha', 'Beta' ] ) ],
			$index['hero']['interactions']['items']
		);
	}

	public function test_apply__plain_item_filter_is_skipped_when_incoming_options_are_discarded() {
		// Arrange.
		$filter_calls = 0;
		$filter = function ( array $plain_item ) use ( &$filter_calls ) {
			++$filter_calls;

			return $plain_item;
		};
		$applier = new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => true,
			fn() => [],
			fn() => false,
			[ 'int-keep' => $this->stored_code_effect_item( 'int-keep', 1, [ 'Alpha', 'Beta' ] ) ],
			$filter
		);
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$applier->apply( $index, [ 'hero' => [ $this->code_effect_interaction( [ $this->code_option( 'First' ) ], null, 'int-keep' ) ] ] );

		// Assert.
		$this->assertSame( 0, $filter_calls );
	}

	public function test_apply__default_plain_item_filter_runs_the_wordpress_filter() {
		// Arrange.
		if ( ! function_exists( 'add_filter' ) ) {
			$this->markTestSkipped( 'Requires the WordPress filter API.' );
		}

		$rejecting_callback = fn() => null;
		add_filter( Interactions_Applier::CODE_EFFECT_PLAIN_ITEM_FILTER, $rejecting_callback );
		$applier = $this->make_applier_with_filter( null );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];

		// Act.
		$result = $applier->apply( $index, [ 'hero' => [ $this->code_effect_interaction( [ $this->code_option( 'First' ) ] ) ] ] );
		remove_filter( Interactions_Applier::CODE_EFFECT_PLAIN_ITEM_FILTER, $rejecting_callback );

		// Assert.
		$this->assertSame( [], $result['warnings']->all() );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__defaults_selected_to_zero_for_new_item_without_selected() {
		// Arrange.
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'First' ) ] );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 0, $this->selected_index( $index ) );
	}

	public function test_apply__remaps_existing_selected_when_first_option_removed() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-1', 2, [ 'Alpha', 'Beta', 'Gamma' ] );
		$interaction = $this->code_effect_interaction(
			[ $this->code_option( 'Beta' ), $this->code_option( 'Gamma' ) ],
			null,
			'int-1'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-1' => $stored ] );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
	}

	public function test_apply__warns_when_existing_selected_option_removed() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-2', 1, [ 'Keep', 'Drop me' ] );
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Keep' ) ], null, 'int-2' );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-2' => $stored ] );

		// Assert.
		$this->assertSame( [ 'code_effect_selected_option_removed' ], $codes );
		$this->assertSame( 0, $this->selected_index( $index ) );
	}

	public function test_apply__keeps_existing_selection_when_rewrite_omits_selected() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-3', 1, [ 'One', 'Two', 'Three' ] );
		$interaction = $this->code_effect_interaction(
			[
				$this->code_option( 'One' ),
				$this->code_option( 'Two' ),
				$this->code_option( 'Three' ),
			],
			null,
			'int-3'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-3' => $stored ] );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
	}

	public function test_apply__defaults_out_of_range_selected_for_new_item() {
		// Arrange.
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Only' ) ], 9 );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction );

		// Assert.
		$this->assertSame( [ 'code_effect_selected_out_of_range' ], $codes );
		$this->assertSame( 0, $this->selected_index( $index ) );
	}

	public function test_apply__rejects_empty_or_too_many_options() {
		// Arrange.
		$too_few = $this->code_effect_interaction( [] );
		$too_many = $this->code_effect_interaction( array_map(
			fn( $index ) => $this->code_option( 'Option ' . $index ),
			range( 0, Code_Effect_Options_Prop_Type::MAX_OPTIONS )
		) );

		// Act.
		[ $empty_index, , $empty_codes ] = $this->apply( $too_few );
		[ $many_index, , $many_codes ] = $this->apply( $too_many );

		// Assert.
		$this->assertSame( [ 'code_effect_options_count' ], $empty_codes );
		$this->assertArrayNotHasKey( 'interactions', $empty_index['hero'] );
		$this->assertSame( [ 'code_effect_options_count' ], $many_codes );
		$this->assertArrayNotHasKey( 'interactions', $many_index['hero'] );
	}

	public function test_apply__rejects_invalid_option_name() {
		// Arrange.
		$interaction = $this->code_effect_interaction( [ [ 'code' => 'fx.animate( element, { opacity: 1 } );' ] ] );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction );

		// Assert.
		$this->assertSame( [ 'code_effect_option_name_invalid' ], $codes );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__fills_code_effect_defaults() {
		// Arrange.
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Reveal' ) ] );
		unset( $interaction['trigger'] );

		// Act.
		[ $index ] = $this->apply( $interaction );

		// Assert.
		$item_value = $index['hero']['interactions']['items'][0]['value'];
		$animation = $item_value['animation']['value'];
		$this->assertSame( Presets::DEFAULT_CODE_EFFECT_TRIGGER, $item_value['trigger']['value'] );
		$this->assertSame( 'in', $animation['type']['value'] );
		$this->assertArrayHasKey( 'timing_config', $animation );
	}

	public function test_apply__merges_filter_warnings_for_existing_code_effect() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-filter', 0, [ 'Reveal' ] );
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Reveal' ) ], 0, 'int-filter' );
		$received_stored_item = null;
		$listener = function ( array $plain_item, array $resolved, $item_index, string $config_id, ?array $stored_item ) use ( &$received_stored_item ) {
			$received_stored_item = $stored_item;

			return [
				[
					'code' => 'code_effect_custom_warning',
					'message' => 'Custom warning from extension.',
				],
				[
					'code' => '',
					'message' => 'ignored',
				],
			];
		};

		// Act.
		[ , , $codes ] = $this->apply( $interaction, [ 'int-filter' => $stored ], true, $listener );

		// Assert.
		$this->assertSame( $stored, $received_stored_item );
		$this->assertContains( 'code_effect_custom_warning', $codes );
		$this->assertNotContains( '', $codes );
	}

	public function test_apply__rejects_code_effect_when_experiment_is_inactive() {
		// Arrange.
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Reveal' ) ] );

		// Act.
		$result = $this->make_applier( false )->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( 'code_effect_experiment_inactive', $result['warnings']->all()[0]['code'] ?? null );
		$this->assertArrayNotHasKey( 'interactions', $index['hero'] );
	}

	public function test_apply__keeps_the_stored_code_effect_when_code_interactions_are_unavailable() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-stored', 0, [ 'Alpha' ] );
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Beta' ) ], null, 'int-stored' );

		// Act.
		$result = $this->make_applier( false, [ 'int-stored' => $stored ] )->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertSame( 'code_effect_experiment_inactive', $result['warnings']->all()[0]['code'] ?? null );
		$this->assertSame( [ $stored ], $index['hero']['interactions']['items'] );
	}

	public function test_apply__maps_selected_by_stored_order_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-guard', 2, [ 'Alpha', 'Beta', 'Gamma' ] );
		$interaction = $this->code_effect_interaction(
			[
				$this->code_option( 'Alpha' ),
				$this->code_option( 'Beta' ),
				$this->code_option( 'Gamma' ),
			],
			0,
			'int-guard'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-guard' => $stored ], false );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 0, $this->selected_index( $index ) );
	}

	public function test_apply__honors_an_explicit_selected_on_an_existing_item() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-explicit', 0, [ 'Alpha', 'Beta' ] );
		$interaction = $this->code_effect_interaction(
			[ $this->code_option( 'Alpha' ), $this->code_option( 'Beta' ) ],
			1,
			'int-explicit'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-explicit' => $stored ] );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
	}

	public function test_apply__keeps_the_stored_selection_without_unfiltered_html_when_selected_is_not_an_integer() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-bad', 1, [ 'Alpha', 'Beta' ] );
		$interaction = $this->code_effect_interaction(
			[ $this->code_option( 'Alpha' ), $this->code_option( 'Beta' ) ],
			null,
			'int-bad'
		);
		$interaction['animation']['code_effect']['selected'] = 'Beta';

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-bad' => $stored ], false );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
	}

	public function test_apply__warns_that_new_code_is_not_saved_without_unfiltered_html() {
		// Arrange.
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'New' ) ] );

		// Act.
		[ , , $codes ] = $this->apply( $interaction, [], false );

		// Assert.
		$this->assertSame( [ 'code_effect_requires_unfiltered_html' ], $codes );
	}

	public function test_apply__warns_that_changed_code_is_not_saved_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-changed', 0, [ 'Alpha' ] );
		$interaction = $this->code_effect_interaction( [ [ 'name' => 'Alpha', 'code' => 'fx.animate( element, { opacity: 0 } );' ] ], null, 'int-changed' );

		// Act.
		[ , , $codes ] = $this->apply( $interaction, [ 'int-changed' => $stored ], false );

		// Assert.
		$this->assertSame( [ 'code_effect_requires_unfiltered_html' ], $codes );
	}

	public function test_apply__keeps_stored_selected_when_fewer_options_are_sent_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-fewer', 2, [ 'Alpha', 'Beta', 'Gamma' ] );
		$interaction = $this->code_effect_interaction(
			[
				$this->code_option( 'Alpha' ),
				$this->code_option( 'Beta' ),
			],
			null,
			'int-fewer'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-fewer' => $stored ], false );

		// Assert.
		$this->assertSame( [ 'code_effect_requires_unfiltered_html' ], $codes );
		$this->assertSame( 2, $this->selected_index( $index ) );
	}

	public function test_apply__keeps_the_selected_duplicate_option_when_names_repeat() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-duplicate', 2, [ 'Alpha', 'Beta', 'Alpha' ] );
		$interaction = $this->code_effect_interaction(
			[ $this->code_option( 'Alpha' ), $this->code_option( 'Beta' ), $this->code_option( 'Alpha' ) ],
			null,
			'int-duplicate'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-duplicate' => $stored ] );

		// Assert.
		$this->assertSame( [], $codes );
		$this->assertSame( 2, $this->selected_index( $index ) );
	}

	public function test_apply__saves_param_value_edits_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-params', 0, [ 'Alpha' ] );
		$stored['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['params'] = $this->stored_text_params( 'old' );
		$option = $this->code_option( 'Alpha' );
		$option['params'] = [
			[
				'key' => 'speed',
				'label' => 'Speed',
				'control' => 'text',
				'value' => 'new',
			],
		];
		$interaction = $this->code_effect_interaction( [ $option ], null, 'int-params' );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-params' => $stored ], false );

		// Assert.
		$saved_option = $index['hero']['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0];
		$this->assertSame( [], $codes );
		$this->assertSame( 'new', $saved_option['value']['params']['value'][0]['value']['value']['value'] );
	}

	public function test_apply__keeps_the_stored_item_when_an_author_sends_an_invalid_option_name() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-keep', 1, [ 'Alpha', 'Beta' ] );
		$interaction = $this->code_effect_interaction( [ [ 'code' => 'fx.animate( element, { opacity: 1 } );' ] ], null, 'int-keep' );

		// Act.
		[ $index, $warnings, $codes ] = $this->apply( $interaction, [ 'int-keep' => $stored ] );

		// Assert.
		$this->assertSame( [ 'code_effect_option_name_invalid' ], $codes );
		$this->assertStringContainsString( 'kept unchanged', $warnings[0]['message'] );
		$this->assertSame( [ $stored ], $index['hero']['interactions']['items'] );
	}

	public function test_apply__skips_option_checks_for_an_existing_item_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-empty', 1, [ 'Alpha', 'Beta' ] );
		$interaction = $this->code_effect_interaction( [], null, 'int-empty' );

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-empty' => $stored ], false );

		// Assert.
		$this->assertNotContains( 'code_effect_options_count', $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
		$this->assertCount( 2, $index['hero']['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'] );
	}

	public function test_apply__warns_when_the_requested_option_is_not_stored_without_unfiltered_html() {
		// Arrange.
		$stored = $this->stored_code_effect_item( 'int-missing', 1, [ 'Alpha', 'Beta' ] );
		$interaction = $this->code_effect_interaction(
			[ $this->code_option( 'Alpha' ), $this->code_option( 'Gamma' ) ],
			1,
			'int-missing'
		);

		// Act.
		[ $index, , $codes ] = $this->apply( $interaction, [ 'int-missing' => $stored ], false );

		// Assert.
		$this->assertContains( 'code_effect_selected_option_unavailable', $codes );
		$this->assertSame( 1, $this->selected_index( $index ) );
	}

	public function test_apply__does_not_collect_stored_code_effects_without_code_effect_items() {
		// Arrange.
		$collected = false;
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$applier = new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => true,
			fn() => [],
			fn() => true,
			function () use ( &$collected ) {
				$collected = true;

				return [];
			}
		);
		$interaction = $this->code_effect_interaction( [ $this->code_option( 'Reveal' ) ] );
		$interaction['animation']['effect'] = 'fade';

		// Act.
		$applier->apply( $index, [ 'hero' => [ $interaction ] ] );

		// Assert.
		$this->assertFalse( $collected );
	}

	private function stored_text_params( string $value ): array {
		return [
			'$$type' => 'code-effect-params',
			'value' => [
				[
					'$$type' => 'code-effect-param',
					'value' => [
						'key' => [
							'$$type' => 'string',
							'value' => 'speed',
						],
						'label' => [
							'$$type' => 'string',
							'value' => 'Speed',
						],
						'control' => [
							'$$type' => 'string',
							'value' => 'text',
						],
						'value' => [
							'$$type' => 'string',
							'value' => $value,
						],
					],
				],
			],
		];
	}
}
