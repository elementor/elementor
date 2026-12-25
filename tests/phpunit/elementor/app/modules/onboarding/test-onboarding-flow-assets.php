<?php

namespace Elementor\Tests\Phpunit\Elementor\App\Modules\Onboarding;

use Elementor\App\Modules\Onboarding\Onboarding_Flow_Assets;
use Elementor\Modules\Mcp\Module as Mcp_Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Onboarding_Flow_Assets extends Elementor_Test_Base {

	private $http_stub;

	public function setUp(): void {
		parent::setUp();

		delete_option( Onboarding_Flow_Assets::TRANSIENT_KEY );

		$this->act_as_role( 'administrator' );
	}

	public function tearDown(): void {
		remove_all_filters( 'elementor/onboarding/flow_assets' );
		remove_all_filters( 'elementor/onboarding/flow_config' );

		if ( $this->http_stub ) {
			remove_filter( 'pre_http_request', $this->http_stub );
		}

		delete_option( Onboarding_Flow_Assets::TRANSIENT_KEY );

		parent::tearDown();
	}

	private function serve_cdn( ?array $flow, int $code = 200 ): void {
		$this->http_stub = function ( $pre, $args, $url ) use ( $flow, $code ) {
			if ( substr( (string) $url, -strlen( '/onboarding/v1/flow.json' ) ) !== '/onboarding/v1/flow.json' ) {
				return $pre;
			}

			return [
				'headers' => [],
				'body' => wp_json_encode( [
					'lastUpdated' => '2026-12-08',
					'flow' => $flow,
				] ),
				'response' => [
					'code' => $code,
					'message' => '',
				],
				'cookies' => [],
				'filename' => null,
			];
		};

		add_filter( 'pre_http_request', $this->http_stub, 10, 3 );
	}

	private function act_as_role( string $role ): void {
		wp_set_current_user( self::factory()->user->create( [ 'role' => $role ] ) );
	}

	public function test_returns_defaults_when_cdn_unavailable(): void {
		$this->serve_cdn( null, 404 );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'existing', $config['variant'] );
		$this->assertTrue( $config['showWebsiteTemplates'] );
		$this->assertFalse( $config['showAgentReady'] );
		$this->assertSame( [ 'variant', 'showWebsiteTemplates', 'showAgentReady', 'isMcpAvailable' ], array_keys( $config ) );
		$this->assertIsBool( $config['isMcpAvailable'] );
	}

	public function test_returns_defaults_when_cdn_inactive(): void {
		$this->serve_cdn( [
			'is_active' => false,
			'onboardingFlowVariant' => 'existing',
			'showWebsiteTemplates' => false,
			'showAgentReady' => true,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['showWebsiteTemplates'] );
		$this->assertFalse( $config['showAgentReady'] );
		$this->assertSame( 'existing', $config['variant'] );
	}

	public function test_returns_defaults_when_is_active_missing(): void {
		$this->serve_cdn( [
			'showWebsiteTemplates' => false,
			'showAgentReady' => true,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['showWebsiteTemplates'] );
		$this->assertFalse( $config['showAgentReady'] );
	}

	public function test_applies_cdn_config_served_under_flow_key(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => 'existing',
			'showWebsiteTemplates' => false,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['showWebsiteTemplates'] );
		$this->assertSame( 'existing', $config['variant'] );
	}

	public function test_raw_assets_filter_can_stub_cdn(): void {
		$this->serve_cdn( null, 404 );

		add_filter(
			'elementor/onboarding/flow_assets',
			static function (): array {
				return [
					'is_active' => true,
					'showWebsiteTemplates' => false,
				];
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['showWebsiteTemplates'] );
	}

	/**
	 * @dataProvider supported_variant_provider
	 */
	public function test_supported_variant_passes_through_once_gate_open( string $variant ): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => $variant,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( $variant, $config['variant'] );
	}

	public function supported_variant_provider(): array {
		return [
			'existing' => [ 'existing' ],
			'choice_after_theme' => [ 'choice_after_theme' ],
			'choice_after_connect' => [ 'choice_after_connect' ],
		];
	}

	public function test_supported_variants_are_all_known(): void {
		// The CDN gate (SUPPORTED_FLOW_VARIANTS) and the sanitizing filter (KNOWN_FLOW_VARIANTS) are separate lists
		// with separate roles. A variant may only be gated on once it is also known: otherwise the filter would
		// revalidate it against KNOWN_FLOW_VARIANTS and fall back to Existing, silently undoing the gate.
		foreach ( Onboarding_Flow_Assets::SUPPORTED_FLOW_VARIANTS as $variant ) {
			$this->assertContains(
				$variant,
				Onboarding_Flow_Assets::KNOWN_FLOW_VARIANTS,
				"Supported variant '{$variant}' must also be a known variant."
			);
		}
	}

	public function test_partial_flow_config_filter_keeps_cdn_variant(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => 'choice_after_connect',
			'showWebsiteTemplates' => true,
		] );

		// A third-party filter that returns only some keys must not reset the CDN-selected variant.
		add_filter(
			'elementor/onboarding/flow_config',
			static function (): array {
				return [ 'showWebsiteTemplates' => false ];
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'choice_after_connect', $config['variant'] );
		$this->assertFalse( $config['showWebsiteTemplates'] );
	}

	/**
	 * @dataProvider invalid_variant_provider
	 */
	public function test_falls_back_to_existing_on_invalid_variant( $variant ): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => $variant,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'existing', $config['variant'] );
	}

	public function invalid_variant_provider(): array {
		return [
			'unknown string' => [ 'bogus' ],
			'empty string' => [ '' ],
			'integer' => [ 1 ],
			'null' => [ null ],
			'array' => [ [ 'existing' ] ],
			'wrong case' => [ 'EXISTING' ],
		];
	}

	public function test_read_bool_falls_back_on_string_false(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'showWebsiteTemplates' => 'false',
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['showWebsiteTemplates'] );
	}

	public function test_applies_show_agent_ready_from_cdn(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'showAgentReady' => true,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['showAgentReady'] );
	}

	public function test_show_agent_ready_missing_defaults_to_false(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'showWebsiteTemplates' => false,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['showAgentReady'] );
	}

	public function test_show_agent_ready_string_falls_back_to_false(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'showAgentReady' => 'true',
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['showAgentReady'] );
	}

	public function test_show_agent_ready_does_not_change_other_keys(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => 'existing',
			'showWebsiteTemplates' => false,
			'showAgentReady' => true,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'existing', $config['variant'] );
		$this->assertFalse( $config['showWebsiteTemplates'] );
		$this->assertTrue( $config['showAgentReady'] );
	}

	public function test_invalid_show_agent_ready_does_not_change_other_keys(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => 'existing',
			'showWebsiteTemplates' => false,
			'showAgentReady' => 'yes',
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'existing', $config['variant'] );
		$this->assertFalse( $config['showWebsiteTemplates'] );
		$this->assertFalse( $config['showAgentReady'] );
	}

	public function test_flow_config_filter_can_force_show_agent_ready(): void {
		$this->serve_cdn( null, 404 );

		add_filter(
			'elementor/onboarding/flow_config',
			static function ( array $config ): array {
				return array_merge( $config, [ 'showAgentReady' => true ] );
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['showAgentReady'] );
		$this->assertSame( 'existing', $config['variant'] );
		$this->assertTrue( $config['showWebsiteTemplates'] );
	}

	public function test_flow_config_filter_can_force_new_variant(): void {
		$this->serve_cdn( null, 404 );

		add_filter(
			'elementor/onboarding/flow_config',
			static function ( array $config ): array {
				return array_merge( $config, [ 'variant' => 'choice_after_connect' ] );
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'choice_after_connect', $config['variant'] );
	}

	public function test_flow_config_filter_output_is_revalidated(): void {
		$this->act_as_role( 'editor' );
		$this->serve_cdn( [
			'is_active' => true,
			'showWebsiteTemplates' => true,
			'showAgentReady' => true,
		] );

		add_filter(
			'elementor/onboarding/flow_config',
			static function (): array {
				return [
					'variant' => 'bogus',
					'showWebsiteTemplates' => 'no',
					'showAgentReady' => 'no',
					'isMcpAvailable' => 1,
				];
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertSame( 'existing', $config['variant'] );
		// A non-bool filter value (the string 'no') is dropped, falling back to the already-validated value.
		$this->assertTrue( $config['showWebsiteTemplates'] );
		// Agent Readiness is gated to admins server-side, so it is false for this editor even though the CDN enabled
		// it; the filter cannot turn it back on (its non-bool 'no' falls back to the gated value).
		$this->assertFalse( $config['showAgentReady'] );
		$this->assertFalse( $config['isMcpAvailable'] );
	}

	public function test_flow_config_filter_non_array_return_keeps_validated_config(): void {
		$this->serve_cdn( [
			'is_active' => true,
			'showWebsiteTemplates' => false,
			'showAgentReady' => true,
		] );

		add_filter(
			'elementor/onboarding/flow_config',
			static function () {
				return null;
			}
		);

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['showWebsiteTemplates'] );
		$this->assertTrue( $config['showAgentReady'] );
		$this->assertSame( 'existing', $config['variant'] );
	}

	public function test_mcp_unavailable_for_user_without_manage_options(): void {
		$this->act_as_role( 'editor' );
		$this->serve_cdn( null, 404 );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['isMcpAvailable'] );
	}

	public function test_mcp_available_for_admin_when_mcp_is_active(): void {
		if ( ! Mcp_Module::is_mcp_server_active() ) {
			$this->markTestSkipped( 'MCP is not active in this environment.' );
		}

		$this->act_as_role( 'administrator' );
		$this->serve_cdn( null, 404 );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertTrue( $config['isMcpAvailable'] );
	}

	public function test_mcp_unavailable_for_admin_when_mcp_is_inactive(): void {
		if ( Mcp_Module::is_mcp_server_active() ) {
			$this->markTestSkipped( 'MCP is active in this environment.' );
		}

		$this->act_as_role( 'administrator' );
		$this->serve_cdn( null, 404 );

		$config = Onboarding_Flow_Assets::get_editor_config();

		$this->assertFalse( $config['isMcpAvailable'] );
	}

	public function test_agent_ready_hidden_from_non_admin_even_when_cdn_enables_it(): void {
		$this->act_as_role( 'editor' );
		$this->serve_cdn( [
			'is_active' => true,
			'onboardingFlowVariant' => 'choice_after_connect',
			'showAgentReady' => true,
		] );

		$config = Onboarding_Flow_Assets::get_editor_config();

		// The Agent Readiness card links to a page gated by `manage_options`; a non-admin must never be offered it,
		// even if the CDN feed turns it on.
		$this->assertFalse( $config['showAgentReady'] );
	}
}
