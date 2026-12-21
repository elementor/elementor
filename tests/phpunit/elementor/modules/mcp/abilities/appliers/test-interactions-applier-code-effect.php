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
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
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
		$stored_code_effects = [],
		bool $can_author_code_effects = true,
		?Closure $get_item_warnings = null
	): Interactions_Applier {
		return new Interactions_Applier(
			$this->make_plain_values_resolver(),
			fn() => $is_code_interactions_active,
			$get_item_warnings ?? fn() => [],
			fn() => $can_author_code_effects,
			$stored_code_effects
		);
	}

	private function code_effect_item( string $ref = 'ce-1', array $params = [], ?string $interaction_id = null ): array {
		$item = [
			'animation' => [
				'effect' => Presets::CODE_EFFECT,
				'code_effect' => [
					'ref' => $ref,
					'params' => $params,
				],
			],
		];

		if ( null !== $interaction_id ) {
			$item['interaction_id'] = $interaction_id;
		}

		return $item;
	}

	private function apply_item( Interactions_Applier $applier, array $item ): array {
		$index = [ 'hero' => [ 'widgetType' => 'e-heading' ] ];
		$result = $applier->apply( $index, [ 'hero' => [ $item ] ] );

		return [
			'result' => $result,
			'items' => $index['hero']['interactions']['items'] ?? [],
		];
	}

	public function test_apply__fills_code_effect_defaults() {
		// Arrange.
		$applier = $this->make_applier();
		$item = $this->code_effect_item();

		// Act.
		$applied = $this->apply_item( $applier, $item );

		// Assert.
		$this->assertTrue( $applied['result']['warnings']->is_empty() );
		$saved = $applied['items'][0]['value'];
		$animation = $saved['animation']['value'];

		$this->assertSame( Presets::DEFAULT_CODE_EFFECT_TRIGGER, $saved['trigger']['value'] );
		$this->assertSame( Presets::DEFAULT_TYPE, $animation['type']['value'] );
		$this->assertSame(
			[ 'size' => Presets::DEFAULT_DURATION, 'unit' => Size_Constants::UNIT_MILLI_SECOND ],
			$animation['timing_config']['value']['duration']['value']
		);
		$this->assertSame(
			[ 'size' => Presets::DEFAULT_DELAY, 'unit' => Size_Constants::UNIT_MILLI_SECOND ],
			$animation['timing_config']['value']['delay']['value']
		);
	}

	public function test_apply__merges_filter_warnings_for_existing_code_effect() {
		// Arrange.
		$stored_item = [ 'value' => [ 'interaction_id' => [ 'value' => 'int-1' ] ] ];
		$received_stored = null;

		$applier = $this->make_applier(
			true,
			[ 'int-1' => $stored_item ],
			true,
			function ( $plain_item, $resolved, $item_index, $config_id, $stored ) use ( &$received_stored ) {
				$received_stored = $stored;

				return [
					[ 'code' => 'code_effect_custom_warning', 'message' => 'Custom warning' ],
				];
			}
		);

		// Act.
		$applied = $this->apply_item( $applier, $this->code_effect_item( 'ce-1', [], 'int-1' ) );

		// Assert.
		$this->assertSame( $stored_item, $received_stored );
		$this->assertSame( [ 'code_effect_custom_warning' ], $applied['result']['warnings']->codes() );
		$this->assertCount( 1, $applied['items'] );
	}

	public function test_apply__rejects_code_effect_when_experiment_is_inactive() {
		// Arrange.
		$applier = $this->make_applier( false );

		// Act.
		$applied = $this->apply_item( $applier, $this->code_effect_item() );

		// Assert.
		$this->assertSame( [ 'code_effect_experiment_inactive' ], $applied['result']['warnings']->codes() );
		$this->assertSame( [], $applied['items'] );
	}

	public function test_apply__does_not_collect_stored_code_effects_without_code_effect_items() {
		// Arrange.
		$collected = false;
		$applier = $this->make_applier(
			true,
			function () use ( &$collected ) {
				$collected = true;

				return [];
			}
		);
		$fade_item = [
			'trigger' => 'load',
			'animation' => [
				'effect' => 'fade',
				'type' => 'in',
				'direction' => '',
				'timing_config' => [
					'duration' => [ 'size' => 300, 'unit' => 'ms' ],
					'delay' => [ 'size' => 0, 'unit' => 'ms' ],
				],
			],
		];

		// Act.
		$applied = $this->apply_item( $applier, $fade_item );

		// Assert.
		$this->assertFalse( $collected );
		$this->assertCount( 1, $applied['items'] );
	}
}
