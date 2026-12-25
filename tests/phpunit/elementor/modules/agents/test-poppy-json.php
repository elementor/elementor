<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Poppy_Json extends Elementor_Test_Base {

	const HTTPS_HOME = 'https://example.org';

	const MCP_CARD_FILTER = 'elementor/agents/link_headers/emit_mcp_card';

	const OAUTH_SERVER_FILTER = 'elementor/agents/oauth_authorization_server/is_applicable';

	private Poppy_Json $poppy_json;

	private Agent_Ready_Settings $settings;

	private Module $module;

	public function setUp(): void {
		parent::setUp();

		Module::reset_physical_file_cache();

		delete_option( Agent_Ready_Settings::OPTION );

		$this->set_site_address( self::HTTPS_HOME );

		$this->module     = new Module();
		$this->settings   = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->poppy_json = new Poppy_Json( $this->settings, $this->module );
	}

	public function tearDown(): void {
		remove_all_filters( self::MCP_CARD_FILTER );
		remove_all_filters( self::OAUTH_SERVER_FILTER );
		remove_all_filters( 'elementor/agents/oauth/authorization_servers' );
		remove_all_filters( 'get_site_icon_url' );

		$this->remove_physical_file();

		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function test_is_enabled__false_until_the_owner_turns_poppy_on() {
		// Act & Assert
		$this->assertFalse( $this->poppy_json->is_enabled() );
	}

	public function test_is_enabled__true_after_the_owner_turns_poppy_on() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, Agent_Ready_Settings::POPPY_ENABLED_KEY, true );

		// Act & Assert
		$this->assertTrue( $this->poppy_json->is_enabled() );
	}

	public function test_is_applicable__true_on_an_https_root_install() {
		// Act & Assert
		$this->assertNull( $this->poppy_json->get_blocking_reason() );
		$this->assertTrue( $this->poppy_json->is_applicable() );
	}

	public function test_get_blocking_reason__not_https_for_an_http_site() {
		// Arrange
		$this->set_site_address( 'http://example.org' );

		// Act & Assert
		$this->assertSame( Poppy_Json::REASON_NOT_HTTPS, $this->poppy_json->get_blocking_reason() );
		$this->assertFalse( $this->poppy_json->is_applicable() );
	}

	public function test_get_blocking_reason__subdirectory_install() {
		// Arrange
		$this->set_site_address( self::HTTPS_HOME . '/blog' );

		// Act & Assert
		$this->assertSame( Poppy_Json::REASON_SUBDIRECTORY_INSTALL, $this->poppy_json->get_blocking_reason() );
	}

	public function test_get_blocking_reason__own_file_when_a_physical_poppy_json_exists() {
		// Arrange
		$this->create_physical_file();

		// Act & Assert
		$this->assertSame( Poppy_Json::REASON_OWN_FILE, $this->poppy_json->get_blocking_reason() );
	}

	public function test_get_blocking_reason__no_oauth_conflict_when_authorization_servers_empty() {
		// Arrange
		add_filter( self::MCP_CARD_FILTER, '__return_true' );

		// Act & Assert
		$this->assertNull( $this->poppy_json->get_blocking_reason() );
	}

	public function test_get_blocking_reason__oauth_conflict_when_the_protected_resource_is_published() {
		// Arrange
		add_filter( self::MCP_CARD_FILTER, '__return_true' );
		add_filter( self::OAUTH_SERVER_FILTER, '__return_true' );

		// Act & Assert
		$this->assertSame( Poppy_Json::REASON_OAUTH_CONFLICT, $this->poppy_json->get_blocking_reason() );
	}

	public function test_get_blocking_reason__oauth_conflict_when_a_third_party_issuer_is_hooked() {
		// Arrange
		add_filter( self::MCP_CARD_FILTER, '__return_true' );
		add_filter(
			'elementor/agents/oauth/authorization_servers',
			static function () {
				return [ 'https://idp.example/' ];
			}
		);

		// Act & Assert
		$this->assertSame( Poppy_Json::REASON_OAUTH_CONFLICT, $this->poppy_json->get_blocking_reason() );
	}

	public function test_cached_file__is_flushed_when_the_site_name_changes() {
		// Arrange
		$poppy_json = new Poppy_Json( $this->settings, $this->module );
		set_transient( $poppy_json->get_transient_key(), [ 'body' => 'cached' ], MINUTE_IN_SECONDS );

		// Act
		do_action( 'updated_option', 'blogname' );

		// Assert
		$this->assertFalse( get_transient( $poppy_json->get_transient_key() ) );
	}

	public function test_generate_content__builds_the_minimal_discovery_document() {
		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( '1.0', $document['protocol_version'] );
		$this->assertSame( get_bloginfo( 'name' ), $document['organization']['name'] );
		$this->assertSame( 'example.org', $document['organization']['domain'] );
		$this->assertEquals( new \stdClass(), $document['web'] );
		$this->assertArrayNotHasKey( 'logo_uri', $document['organization'] );
		$this->assertArrayNotHasKey( 'apis', $document );
		$this->assertArrayNotHasKey( 'auth', $document );
		$this->assertArrayNotHasKey( 'tasks', $document );
		$this->assertArrayNotHasKey( 'extensions', $document );
	}

	public function test_generate_content__encodes_a_unicode_host_as_punycode() {
		// Arrange
		$this->set_site_address( 'https://münchen.example' );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( 'xn--mnchen-3ya.example', $document['organization']['domain'] );
	}

	public function test_generate_content__falls_back_to_the_lowercased_host_when_punycode_encoding_fails() {
		// Arrange
		$host = 'ü' . str_repeat( 'a', 70 ) . '.example';
		$this->set_site_address( 'https://' . $host );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( $host, $document['organization']['domain'] );
	}

	public function test_cached_file__is_flushed_when_the_home_url_changes() {
		// Arrange
		$poppy_json = new Poppy_Json( $this->settings, $this->module );
		set_transient( $poppy_json->get_transient_key(), [ 'body' => 'cached' ], MINUTE_IN_SECONDS );

		// Act
		do_action( 'updated_option', 'home' );

		// Assert
		$this->assertFalse( get_transient( $poppy_json->get_transient_key() ) );
	}

	public function test_cached_file__is_flushed_when_the_site_url_changes() {
		// Arrange
		$poppy_json = new Poppy_Json( $this->settings, $this->module );
		set_transient( $poppy_json->get_transient_key(), [ 'body' => 'cached' ], MINUTE_IN_SECONDS );

		// Act
		do_action( 'updated_option', 'siteurl' );

		// Assert
		$this->assertFalse( get_transient( $poppy_json->get_transient_key() ) );
	}

	public function test_generate_content__keeps_a_non_default_port_in_the_domain() {
		// Arrange
		$this->set_site_address( 'https://example.org:8443' );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( 'example.org:8443', $document['organization']['domain'] );
	}

	public function test_generate_content__includes_an_https_logo() {
		// Arrange
		add_filter( 'get_site_icon_url', fn() => 'https://example.org/icon.png' );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( 'https://example.org/icon.png', $document['organization']['logo_uri'] );
	}

	public function test_generate_content__leaves_out_a_logo_that_is_not_https() {
		// Arrange
		add_filter( 'get_site_icon_url', fn() => 'http://example.org/icon.png' );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertArrayNotHasKey( 'logo_uri', $document['organization'] );
	}

	public function test_generate_content__lists_openapi_when_it_is_publishable() {
		// Arrange
		$openapi = $this->createMock( Openapi_Spec::class );
		$openapi->method( 'is_publishable' )->willReturn( true );
		$this->module->add_component( 'openapi_spec', $openapi );

		// Act
		$document = $this->poppy_json->generate_content();

		// Assert
		$this->assertSame( 'openapi', $document['apis'][0]['type'] );
		$this->assertSame( self::HTTPS_HOME . '/openapi.json', $document['apis'][0]['url'] );
	}

	private function set_site_address( string $address ): void {
		update_option( 'home', $address );
		update_option( 'siteurl', $address );
	}

	private function get_physical_file_path(): string {
		return Module::get_llms_file_root_path() . '.well-known/' . Poppy_Json::SLUG;
	}

	private function create_physical_file(): void {
		wp_mkdir_p( dirname( $this->get_physical_file_path() ) );
		file_put_contents( $this->get_physical_file_path(), '{}' );
	}

	private function remove_physical_file(): void {
		if ( file_exists( $this->get_physical_file_path() ) ) {
			unlink( $this->get_physical_file_path() );
		}
	}
}
