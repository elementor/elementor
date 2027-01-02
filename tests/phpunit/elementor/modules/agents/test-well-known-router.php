<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Mcp_Discovery;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Agent_Skills;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Auth_Md;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Oauth_Authorization_Server;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Oauth_Protected_Resource;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Well_Known_Router extends Elementor_Test_Base {

	private Well_Known_Router $router;

	private Agent_Ready_Settings $settings;

	private string $original_request_uri;

	public function setUp(): void {
		parent::setUp();

		$this->original_request_uri = $_SERVER['REQUEST_URI'] ?? '/';

		delete_option( Agent_Ready_Settings::OPTION );

		$this->settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();

		$this->router = new Well_Known_Router( $this->settings );
		$this->router->register_endpoint( new Auth_Md() );
	}

	public function tearDown(): void {
		$_SERVER['REQUEST_URI'] = $this->original_request_uri;

		remove_all_filters( 'elementor/agents/link_headers/emit_mcp_card' );
		remove_all_filters( 'elementor/agents/oauth_authorization_server/is_applicable' );
		remove_all_filters( 'elementor/agents/oauth/authorization_servers' );
		remove_all_filters( 'elementor/agents/oauth/scopes' );

		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function test_maybe_handle__falls_through_for_non_well_known_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/about';

		// Act
		ob_start();
		$this->router->maybe_handle();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_maybe_handle__falls_through_for_unknown_well_known_slug() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/.well-known/unknown-endpoint';

		// Act
		ob_start();
		$this->router->maybe_handle();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_maybe_handle__falls_through_when_agent_discovery_disabled() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', false );
		$_SERVER['REQUEST_URI'] = '/.well-known/auth.md';

		// Act
		ob_start();
		$this->router->maybe_handle();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_maybe_handle__serves_only_poppy_when_agent_discovery_is_off() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', false );

		$poppy = $this->create_endpoint_mock( Poppy_Json::class, Poppy_Json::SLUG );
		$poppy->expects( $this->once() )->method( 'is_enabled' )->willReturn( false );
		$agent_skills = $this->create_endpoint_mock( Agent_Skills::class, Agent_Skills::INDEX_SLUG );
		$agent_skills->method( 'get_legacy_redirect_slugs' )->willReturn( [ Agent_Skills::LEGACY_SLUG ] );
		$agent_skills->expects( $this->never() )->method( 'is_enabled' );

		$this->router->register_endpoint( $poppy );
		$this->router->register_endpoint( $agent_skills );

		// Act
		ob_start();
		foreach ( [ Poppy_Json::SLUG, Agent_Skills::INDEX_SLUG, Agent_Skills::LEGACY_SLUG ] as $slug ) {
			$_SERVER['REQUEST_URI'] = '/.well-known/' . $slug;
			$this->router->maybe_handle();
		}
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_get_applicable_endpoints__lists_canonical_slugs_of_applicable_endpoints_only() {
		// Arrange
		$this->router->register_endpoint( new Oauth_Authorization_Server() );
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', false );

		// Act
		$applicable = $this->router->get_applicable_endpoints();

		// Assert
		$this->assertSame( [ 'auth.md' ], array_keys( $applicable ) );
	}

	private function create_endpoint_mock( string $class_name, string $slug ) {
		$endpoint = $this->createMock( $class_name );
		$endpoint->method( 'get_well_known_slug' )->willReturn( $slug );
		$endpoint->method( 'get_slug_aliases' )->willReturn( [] );

		return $endpoint;
	}

	public function test_get_normalized_path__matches_subdirectory_install() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );
		$_SERVER['REQUEST_URI'] = '/blog/.well-known/auth.md?foo=bar';

		$method = new \ReflectionMethod( Well_Known_Router::class, 'get_normalized_path' );
		$method->setAccessible( true );

		// Act
		$path = $method->invoke( $this->router );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertSame( '/.well-known/auth.md', $path );
	}

	public function test_get_normalized_path__decodes_percent_encoded_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/%D7%A9%D7%9C%D7%95%D7%9D/.well-known/auth.md';

		$method = new \ReflectionMethod( Well_Known_Router::class, 'get_normalized_path' );
		$method->setAccessible( true );

		// Act
		$path = $method->invoke( $this->router );

		// Assert
		$this->assertSame( '/שלום/.well-known/auth.md', $path );
	}

	public function test_get_normalized_path__rejects_blogpost_on_blog_install() {
		// Arrange
		$original_home = get_option( 'home' );
		update_option( 'home', 'http://example.com/blog' );
		$_SERVER['REQUEST_URI'] = '/blogpost/.well-known/auth.md';

		$method = new \ReflectionMethod( Well_Known_Router::class, 'get_normalized_path' );
		$method->setAccessible( true );

		try {
			// Act
			$path = $method->invoke( $this->router );
		} finally {
			// Cleanup
			update_option( 'home', $original_home );
		}

		// Assert
		$this->assertSame( '', $path );
	}

	public function test_get_active_endpoints__includes_auth_md_when_enabled() {
		// Act
		$active = $this->router->get_active_endpoints();

		// Assert
		$this->assertArrayHasKey( 'auth.md', $active );
		$this->assertInstanceOf( Auth_Md::class, $active['auth.md'] );
	}

	public function test_is_endpoint_active__checks_only_the_requested_slug() {
		// Act & Assert
		$this->assertTrue( $this->router->is_endpoint_active( 'auth.md' ) );
		$this->assertFalse( $this->router->is_endpoint_active( 'poppy.json' ) );
		$this->assertFalse( $this->router->is_endpoint_active( 'missing.json' ) );
	}

	public function test_auth_md__generates_authentication_markdown() {
		// Arrange
		$auth_md = new Auth_Md();
		$method = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringContainsString( '# Authentication', $content );
	}

	public function test_auth_md__lists_oauth_before_application_passwords_when_applicable() {
		// Arrange
		add_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Cleanup
		remove_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );

		// Assert
		$this->assertStringContainsString( '### OAuth 2.1 + PKCE (available)', $content );
		$this->assertStringContainsString( '### Application Passwords (active)', $content );
		$this->assertLessThan(
			strpos( $content, '### Application Passwords (active)' ),
			strpos( $content, '### OAuth 2.1 + PKCE (available)' )
		);
	}

	public function test_auth_md__omits_mcp_sections_when_not_advertised() {
		// Arrange
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringContainsString( '.well-known/api-catalog', $content );
		$this->assertStringContainsString( '### Application Passwords (active)', $content );
		$this->assertStringNotContainsString( 'oauth-protected-resource', $content );
		$this->assertStringNotContainsString( 'server-card.json', $content );
		$this->assertStringNotContainsString( '## MCP Endpoint', $content );
		$this->assertStringNotContainsString( Mcp_Discovery::get_server_url(), $content );
		$this->assertStringNotContainsString( 'with every MCP request', $content );
		$this->assertStringNotContainsString( '## Audit Log', $content );
		$this->assertStringNotContainsString( 'retained for 30 days', $content );
	}

	public function test_auth_md__includes_mcp_sections_when_advertised() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringNotContainsString( 'oauth-protected-resource', $content );
		$this->assertStringContainsString( 'server-card.json', $content );
		$this->assertStringContainsString( '## MCP Endpoint', $content );
		$this->assertStringContainsString( Mcp_Discovery::get_server_url(), $content );
		$this->assertStringContainsString( 'with every MCP request', $content );
		$this->assertStringNotContainsString( '## Audit Log', $content );
		$this->assertStringNotContainsString( 'retained for 30 days', $content );
		$this->assertLessThan(
			strpos( $content, '## Authentication Methods' ),
			strpos( $content, '## MCP Endpoint' )
		);
	}

	public function test_auth_md__includes_protected_resource_when_local_oauth_is_applicable() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringContainsString(
			'> - Protected resource: `' . trailingslashit( home_url() ) . '.well-known/oauth-protected-resource`',
			$content
		);
	}

	public function test_auth_md__includes_protected_resource_when_third_party_issuer_is_hooked() {
		// Arrange
		$issuer = 'https://idp.example/';
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter(
			'elementor/agents/oauth/authorization_servers',
			static function () use ( $issuer ) {
				return [ $issuer ];
			}
		);
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringContainsString( 'oauth-protected-resource', $content );
	}

	public function test_auth_md__omits_oauth_section_when_not_applicable() {
		// Arrange
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Assert
		$this->assertStringContainsString( '### Application Passwords (active)', $content );
		$this->assertStringNotContainsString( '### OAuth 2.1 + PKCE (available)', $content );
	}

	public function test_auth_md__does_not_advertise_undocumented_identifiers() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		$auth_md = new Auth_Md();
		$method  = new \ReflectionMethod( Auth_Md::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $auth_md );

		// Cleanup
		remove_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );

		// Assert
		$this->assertStringNotContainsString( 'elementor_agent', $content );
		$this->assertStringNotContainsString( 'Required capability', $content );
	}

	public function test_oauth_protected_resource__not_applicable_when_authorization_servers_empty() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		$resource = new Oauth_Protected_Resource();

		// Act
		$applicable = $resource->is_applicable();
		$servers    = $resource->get_authorization_servers();

		// Assert
		$this->assertSame( [], $servers );
		$this->assertFalse( $applicable );
	}

	public function test_oauth_protected_resource__uses_home_when_local_oauth_is_applicable() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );
		$resource = new Oauth_Protected_Resource();
		$method   = new \ReflectionMethod( Oauth_Protected_Resource::class, 'generate_content' );
		$method->setAccessible( true );
		$home = trailingslashit( home_url() );

		// Act
		$servers  = $resource->get_authorization_servers();
		$content  = $method->invoke( $resource );

		// Assert
		$this->assertTrue( $resource->is_applicable() );
		$this->assertSame( [ $home ], $servers );
		$this->assertSame( [ $home ], $content['authorization_servers'] );
	}

	public function test_oauth_protected_resource__uses_third_party_issuers_when_hooked() {
		// Arrange
		$issuers = [ 'https://idp.example/', 'https://auth.example/oauth/' ];
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter(
			'elementor/agents/oauth/authorization_servers',
			static function () use ( $issuers ) {
				return $issuers;
			}
		);
		$resource = new Oauth_Protected_Resource();
		$method   = new \ReflectionMethod( Oauth_Protected_Resource::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$servers = $resource->get_authorization_servers();
		$content = $method->invoke( $resource );

		// Assert
		$this->assertTrue( $resource->is_applicable() );
		$this->assertSame( $issuers, $servers );
		$this->assertSame( $issuers, $content['authorization_servers'] );
	}

	public function test_oauth_protected_resource__normalizes_filtered_authorization_servers() {
		// Arrange
		add_filter(
			'elementor/agents/oauth/authorization_servers',
			static function () {
				return [ ' https://idp.example/ ', '', 42, 'https://idp.example/', null ];
			}
		);
		$resource = new Oauth_Protected_Resource();

		// Act
		$servers = $resource->get_authorization_servers();

		// Assert
		$this->assertSame( [ 'https://idp.example/' ], $servers );
	}

	public function test_oauth_protected_resource__omits_scopes_supported_by_default() {
		// Arrange
		$resource = new Oauth_Protected_Resource();
		$method   = new \ReflectionMethod( Oauth_Protected_Resource::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $resource );

		// Assert
		$this->assertArrayNotHasKey( 'scopes_supported', $content );
	}

	public function test_oauth_protected_resource__includes_scopes_supported_when_filtered() {
		// Arrange
		add_filter(
			'elementor/agents/oauth/scopes',
			static function () {
				return [ 'elementor:read' ];
			}
		);
		$resource = new Oauth_Protected_Resource();
		$method   = new \ReflectionMethod( Oauth_Protected_Resource::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $resource );

		// Assert
		$this->assertSame( [ 'elementor:read' ], $content['scopes_supported'] );
	}

	public function test_oauth_authorization_server__omits_scopes_supported_by_default() {
		// Arrange
		$server = new Oauth_Authorization_Server();
		$method = new \ReflectionMethod( Oauth_Authorization_Server::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $server );

		// Assert
		$this->assertArrayNotHasKey( 'scopes_supported', $content );
	}

	public function test_oauth_authorization_server__includes_scopes_supported_when_filtered() {
		// Arrange
		$filter = static function () {
			return [ 'elementor:read' ];
		};
		add_filter( 'elementor/agents/oauth/scopes', $filter );
		$server = new Oauth_Authorization_Server();
		$method = new \ReflectionMethod( Oauth_Authorization_Server::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $server );

		// Cleanup
		remove_filter( 'elementor/agents/oauth/scopes', $filter );

		// Assert
		$this->assertSame( [ 'elementor:read' ], $content['scopes_supported'] );
	}

	public function test_ard_manifest__omits_protected_resource_when_mcp_card_off() {
		// Arrange
		$manifest = new Ard_Manifest( null );
		$method   = new \ReflectionMethod( Ard_Manifest::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $manifest );

		// Assert
		$this->assertArrayHasKey( 'documentation', $content['capabilities']['auth'] );
		$this->assertArrayNotHasKey( 'protected_resource', $content['capabilities']['auth'] );
	}

	public function test_ard_manifest__omits_protected_resource_when_authorization_servers_empty() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		$manifest = new Ard_Manifest( null );
		$method   = new \ReflectionMethod( Ard_Manifest::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $manifest );

		// Assert
		$this->assertArrayNotHasKey( 'protected_resource', $content['capabilities']['auth'] );
	}

	public function test_ard_manifest__includes_protected_resource_when_local_oauth_is_applicable() {
		// Arrange
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );
		$manifest = new Ard_Manifest( null );
		$method   = new \ReflectionMethod( Ard_Manifest::class, 'generate_content' );
		$method->setAccessible( true );

		// Act
		$content = $method->invoke( $manifest );

		// Assert
		$this->assertSame(
			trailingslashit( home_url() ) . '.well-known/oauth-protected-resource',
			$content['capabilities']['auth']['protected_resource']
		);
	}

	public function test_flush_all_caches__clears_registered_endpoint_transients() {
		// Arrange
		$auth_md = new Auth_Md();
		$this->router->register_endpoint( $auth_md );
		set_transient( $auth_md->get_transient_key(), [ 'body' => 'cached' ], MINUTE_IN_SECONDS );

		// Act
		$this->router->flush_all_caches();

		// Assert
		$this->assertFalse( get_transient( $auth_md->get_transient_key() ) );
	}
}
