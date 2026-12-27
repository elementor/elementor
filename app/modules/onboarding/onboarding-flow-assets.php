<?php

namespace Elementor\App\Modules\Onboarding;

use Elementor\Includes\EditorAssetsAPI;
use Elementor\Modules\Mcp\Module as Mcp_Module;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Onboarding_Flow_Assets {

	const TRANSIENT_KEY = '_elementor_onboarding_flow_assets';

	const FLOW_VARIANT_EXISTING = 'existing';
	const FLOW_VARIANT_CHOICE_AFTER_THEME = 'choice_after_theme';
	const FLOW_VARIANT_CHOICE_AFTER_CONNECT = 'choice_after_connect';

	const KNOWN_FLOW_VARIANTS = [
		self::FLOW_VARIANT_EXISTING,
		self::FLOW_VARIANT_CHOICE_AFTER_THEME,
		self::FLOW_VARIANT_CHOICE_AFTER_CONNECT,
	];

	const SUPPORTED_FLOW_VARIANTS = [
		self::FLOW_VARIANT_EXISTING,
		self::FLOW_VARIANT_CHOICE_AFTER_THEME,
		self::FLOW_VARIANT_CHOICE_AFTER_CONNECT,
	];

	public static function get_editor_config(): array {
		$assets = self::get_raw_assets_data();

		if ( empty( $assets['is_active'] ) ) {
			$config = self::get_defaults();
		} else {
			$config = [
				'variant' => self::read_enum( $assets, 'onboardingFlowVariant', self::SUPPORTED_FLOW_VARIANTS, self::FLOW_VARIANT_EXISTING ),
				'showWebsiteTemplates' => self::read_bool( $assets, 'showWebsiteTemplates', true ),
				'showAgentReady' => self::read_bool( $assets, 'showAgentReady', false ),
			];
		}

		$config['isMcpAvailable'] = self::is_mcp_available();

		// The Agent Readiness card links into the agents-ready admin page, which requires the agents module and
		// `manage_options`. Gate the CDN-provided flag by that here (as isMcpAvailable is), so turning it on in the
		// feed can never surface a card that links to a page the current user cannot open.
		$config['showAgentReady'] = $config['showAgentReady'] && self::is_agent_ready_available();

		$filtered = apply_filters( 'elementor/onboarding/flow_config', $config );

		return self::sanitize_filtered_config( $filtered, $config );
	}

	private static function get_raw_assets_data(): array {
		$api = new EditorAssetsAPI( [
			EditorAssetsAPI::ASSETS_DATA_TRANSIENT_KEY => self::TRANSIENT_KEY,
			EditorAssetsAPI::ASSETS_DATA_URL => EditorAssetsAPI::PRODUCTION_URL . '/onboarding/v1/flow.json',
			EditorAssetsAPI::ASSETS_DATA_KEY => 'flow',
		] );

		$assets = $api->get_assets_data();
		$filtered = apply_filters( 'elementor/onboarding/flow_assets', is_array( $assets ) ? $assets : [] );

		return is_array( $filtered ) ? $filtered : [];
	}

	private static function get_defaults(): array {
		return [
			'variant' => self::FLOW_VARIANT_EXISTING,
			'showWebsiteTemplates' => true,
			'showAgentReady' => false,
		];
	}

	private static function read_enum( array $assets, string $key, array $allowed, string $fallback ): string {
		if ( ! isset( $assets[ $key ] ) || ! in_array( $assets[ $key ], $allowed, true ) ) {
			return $fallback;
		}

		return $assets[ $key ];
	}

	private static function read_bool( array $assets, string $key, bool $fallback ): bool {
		if ( ! array_key_exists( $key, $assets ) ) {
			return $fallback;
		}

		if ( ! is_bool( $assets[ $key ] ) ) {
			return $fallback;
		}

		return $assets[ $key ];
	}

	private static function is_mcp_available(): bool {
		return Mcp_Module::is_mcp_server_active() && current_user_can( 'manage_options' );
	}

	private static function is_agent_ready_available(): bool {
		return null !== Plugin::$instance->modules_manager->get_modules( 'agents' )
			&& current_user_can( 'manage_options' );
	}

	private static function sanitize_filtered_config( $filtered, array $validated ): array {
		if ( ! is_array( $filtered ) ) {
			return $validated;
		}

		return [
			'variant' => self::read_enum( $filtered, 'variant', self::KNOWN_FLOW_VARIANTS, $validated['variant'] ),
			'showWebsiteTemplates' => self::read_bool( $filtered, 'showWebsiteTemplates', $validated['showWebsiteTemplates'] ),
			'showAgentReady' => self::read_bool( $filtered, 'showAgentReady', $validated['showAgentReady'] ),
			'isMcpAvailable' => self::read_bool( $filtered, 'isMcpAvailable', $validated['isMcpAvailable'] ),
		];
	}
}
