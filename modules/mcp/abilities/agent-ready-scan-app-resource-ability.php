<?php

namespace Elementor\Modules\Mcp\Abilities;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Agent_Ready_Scan_App_Resource_Ability extends Abstract_Ability {

	const URI = 'ui://elementor/agent-ready-scan';
	const MIME_TYPE = 'text/html;profile=mcp-app';

	protected function get_ability_id(): string {
		return 'elementor/agent-ready-scan-app';
	}

	public function is_exposed_via_proxy(): bool {
		return false;
	}

	protected function get_definition(): Ability_Definition {
		return new Ability_Definition(
			__( 'Agent Ready Scan UI', 'elementor' ),
			__( 'Interactive MCP App view for displaying Elementor Agent Ready scan results.', 'elementor' ),
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type'        => 'resource',
					'uri'         => self::URI,
					'public'      => true,
					'mimeType'    => self::MIME_TYPE,
					'description' => __( 'Interactive MCP App view for displaying Elementor Agent Ready scan results.', 'elementor' ),
				],
			],
			fn() => current_user_can( 'manage_options' )
		);
	}

	public function execute( $input = [] ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new \WP_Error(
				'rest_forbidden',
				__( 'Sorry, you are not allowed to do that.', 'elementor' ),
				[ 'status' => \WP_Http::FORBIDDEN ]
			);
		}

		$file = dirname( __DIR__ ) . '/static-resources/apps/agent-ready-scan.html';

		if ( ! is_readable( $file ) ) {
			return new \WP_Error(
				'mcp_app_missing',
				__( 'Agent Ready Scan UI resource is unavailable.', 'elementor' ),
				[ 'status' => \WP_Http::INTERNAL_SERVER_ERROR ]
			);
		}

		$contents = file_get_contents( $file );

		if ( false === $contents ) {
			return new \WP_Error(
				'mcp_app_read_failed',
				__( 'Failed to read Agent Ready Scan UI resource.', 'elementor' ),
				[ 'status' => \WP_Http::INTERNAL_SERVER_ERROR ]
			);
		}

		return $contents;
	}
}
