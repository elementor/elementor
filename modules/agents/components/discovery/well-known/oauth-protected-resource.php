<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Components\Discovery\Mcp_Discovery;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * OAuth Protected Resource Metadata — /.well-known/oauth-protected-resource
 * (RFC 9728)
 *
 * Tells agents and OAuth clients that this resource server requires a bearer
 * token and where to obtain one. This is the first document an OAuth 2.1
 * client reads when it encounters a 401 from the MCP endpoint.
 *
 * Published only when MCP is advertised and at least one authorization
 * server URL is available (local OAuth module or a third-party issuer).
 * scopes_supported expand via filter without changing the document location
 * or shape.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9728
 */
class Oauth_Protected_Resource extends Abstract_Well_Known_Endpoint {

	public function get_id(): string {
		return 'oauth_protected_resource';
	}

	public function get_well_known_slug(): string {
		return 'oauth-protected-resource';
	}

	/**
	 * Applicable when the MCP server is advertised and at least one
	 * authorization server can issue tokens for this resource.
	 */
	public function is_applicable(): bool {
		if ( ! apply_filters( 'elementor/agents/link_headers/emit_mcp_card', false ) ) {
			return false;
		}

		return ! empty( $this->get_authorization_servers() );
	}

	/**
	 * Authorization server issuer URLs for this protected resource.
	 *
	 * Default is empty. When the local authorization-server endpoint is
	 * applicable, the site home is included. Third-party issuers can append
	 * via the filter; each URL must serve valid RFC 8414 metadata.
	 *
	 * @return string[]
	 */
	public function get_authorization_servers(): array {
		$default = [];

		if ( apply_filters( 'elementor/agents/oauth_authorization_server/is_applicable', false ) ) {
			$default[] = trailingslashit( home_url() );
		}

		/**
		 * Filter the authorization server issuer URLs advertised for this
		 * protected resource.
		 *
		 * Each value must be a non-empty string URL that serves valid
		 * RFC 8414 authorization-server metadata. Runtime fetch is not
		 * performed — validity is the integrator's responsibility.
		 *
		 * @param string[] $authorization_servers Issuer URLs.
		 */
		$servers = apply_filters( 'elementor/agents/oauth/authorization_servers', $default );

		return $this->normalize_authorization_servers( $servers );
	}

	protected function generate_content(): array {
		$home         = trailingslashit( home_url() );
		$mcp_endpoint = Mcp_Discovery::get_server_url();

		$document = [
			'resource'                              => $mcp_endpoint,
			'authorization_servers'                 => $this->get_authorization_servers(),
			'bearer_methods_supported'              => [ 'header' ],
			'resource_documentation'                => $home . '.well-known/auth.md',
			'resource_signing_alg_values_supported' => [],
		];

		$scopes = $this->get_scopes();
		if ( ! empty( $scopes ) ) {
			$document['scopes_supported'] = $scopes;
		}

		/**
		 * Filter the OAuth protected resource metadata.
		 *
		 * @param array  $document The metadata document.
		 * @param string $home     The site home URL.
		 */
		return (array) apply_filters( 'elementor/agents/oauth_protected_resource', $document, $home );
	}

	/**
	 * @param mixed $servers Filtered authorization server list.
	 * @return string[]
	 */
	private function normalize_authorization_servers( $servers ): array {
		if ( ! is_array( $servers ) ) {
			return [];
		}

		$normalized = [];

		foreach ( $servers as $server ) {
			if ( ! is_string( $server ) ) {
				continue;
			}

			$server = trim( $server );

			if ( '' === $server ) {
				continue;
			}

			$normalized[] = $server;
		}

		return array_values( array_unique( $normalized ) );
	}

	private function get_scopes(): array {
		/**
		 * Filter the scopes listed in the protected resource metadata.
		 *
		 * Empty by default — no OAuth scopes are defined until the OAuth
		 * module registers real ones.
		 *
		 * @param string[] $scopes Current scope list.
		 */
		return (array) apply_filters( 'elementor/agents/oauth/scopes', [] );
	}
}
