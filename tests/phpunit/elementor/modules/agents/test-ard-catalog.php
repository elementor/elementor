<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Organization_Identity;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Issuer_Guard;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Abstract_Well_Known_Endpoint;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Agent_Skills;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Catalog;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Testable_Ard_Catalog_Without_Intl extends Ard_Catalog {
	protected function idn_to_ascii( string $host ) {
		return false;
	}
}

class Test_Ard_Catalog extends Elementor_Test_Base {

	const ENTRIES_FILTER = 'elementor/agents/ard_catalog/entries';

	const IS_APPLICABLE_FILTER = 'elementor/agents/ard_catalog/is_applicable';

	const MCP_ACTIVE_FILTER = 'elementor/agents/mcp_server/is_active';

	const AGENT_SKILLS_FILTER = 'elementor/agents/agent_skills/index_entries';

	const VALID_SKILL_DIGEST = 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

	private Ard_Catalog $ard_catalog;

	private Agent_Ready_Settings $settings;

	private Module $module;

	public function setUp(): void {
		parent::setUp();

		Module::reset_physical_file_cache();

		delete_option( Agent_Ready_Settings::OPTION );
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );

		$this->module = new Module();
		$this->settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->ard_catalog = new Ard_Catalog( $this->module );
	}

	public function tearDown(): void {
		remove_all_filters( self::ENTRIES_FILTER );
		remove_all_filters( self::IS_APPLICABLE_FILTER );
		remove_all_filters( self::MCP_ACTIVE_FILTER );
		remove_all_filters( self::AGENT_SKILLS_FILTER );
		remove_all_filters( 'pre_option_active_plugins' );
		remove_all_filters( 'elementor/agents/poppy/is_applicable' );
		remove_all_filters( 'pre_http_request' );

		delete_option( Agent_Ready_Settings::OPTION );
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );
		delete_option( Organization_Identity::YOAST_TITLES_OPTION );
		delete_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		delete_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY );

		if ( isset( $this->ard_catalog ) ) {
			$this->ard_catalog->flush_cache();
		}

		Module::reset_physical_file_cache();

		parent::tearDown();
	}

	public function test_generate_content__includes_llms_txt_entry_when_llms_is_advertised() {
		// Arrange
		$home = trailingslashit( home_url() );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$identifier = 'urn:air:' . $this->get_host() . ':llms-txt:document';
		$this->assertArrayHasKey( $identifier, $entries );
		$this->assertSame( $home . 'llms.txt', $entries[ $identifier ]['url'] );
		$this->assertSame( Ard_Catalog::LLMS_TXT_MEDIA_TYPE, $entries[ $identifier ]['type'] );
	}

	public function test_generate_content__omits_llms_txt_entry_when_llms_is_disabled() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_LLMS_TXT, 'enabled', false );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertStringNotContainsString( 'llms-txt', wp_json_encode( $content ) );
	}

	public function test_generate_content__omits_agent_skills_entry_when_index_is_empty() {
		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertStringNotContainsString( 'agent-skills', wp_json_encode( $content ) );
	}

	public function test_generate_content__includes_agent_skills_entry_when_index_has_skills() {
		// Arrange
		add_filter( self::AGENT_SKILLS_FILTER, static function () {
			return [
				[
					'name'        => 'site-overview',
					'type'        => Agent_Skills::TYPE_SKILL_MD,
					'description' => 'Summarize this site for agents.',
					'url'         => '/.well-known/agent-skills/site-overview/SKILL.md',
					'digest'      => self::VALID_SKILL_DIGEST,
				],
			];
		} );
		$home = trailingslashit( home_url() );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$identifier = 'urn:air:' . $this->get_host() . ':agent-skills:skills';
		$this->assertArrayHasKey( $identifier, $entries );
		$this->assertSame( $home . '.well-known/' . Agent_Skills::INDEX_SLUG, $entries[ $identifier ]['url'] );
		$this->assertSame( 'application/json', $entries[ $identifier ]['type'] );
	}

	public function test_generate_content__declares_ai_catalog_spec_version() {
		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertSame( Ard_Catalog::SPEC_VERSION, $content['specVersion'] );
		$this->assertIsArray( $content['entries'] );
	}

	public function test_generate_content__every_entry_has_required_ard_fields() {
		// Arrange
		$identifier_prefix = 'urn:air:' . $this->get_host() . ':';

		// Act
		$entries = $this->invoke_generate_content()['entries'];

		// Assert
		$this->assertNotEmpty( $entries );
		foreach ( $entries as $entry ) {
			$this->assertStringStartsWith( $identifier_prefix, $entry['identifier'] );
			$this->assertNotEmpty( $entry['displayName'] );
			$this->assertNotEmpty( $entry['type'] );
			$this->assertCount( 1, array_intersect_key( $entry, array_flip( [ 'url', 'data' ] ) ) );
		}
	}

	public function test_generate_content__entries_filter_can_append_an_entry() {
		// Arrange
		$custom_entry = [
			'identifier'  => 'urn:air:' . $this->get_host() . ':custom:mcp',
			'displayName' => 'Custom MCP server',
			'type'        => 'application/json',
			'url'         => trailingslashit( home_url() ) . 'custom.json',
		];
		add_filter( self::ENTRIES_FILTER, static function ( array $entries ) use ( $custom_entry ) {
			$entries[] = $custom_entry;

			return $entries;
		} );

		// Act
		$entries = $this->invoke_generate_content()['entries'];

		// Assert
		$this->assertSame( $custom_entry, end( $entries ) );
	}

	public function test_get_slug_aliases__registers_ai_catalog_path_on_router() {
		// Arrange
		$router = $this->module->get_component( 'well_known_router' );

		// Act
		$endpoints = $router->get_all_endpoints();

		// Assert
		$this->assertArrayHasKey( 'ard.json', $endpoints );
		$this->assertArrayHasKey( 'ai-catalog.json', $endpoints );
		$this->assertInstanceOf( Ard_Catalog::class, $endpoints['ai-catalog.json'] );
	}

	public function test_is_applicable__returns_true_by_default() {
		// Act
		$applicable = $this->ard_catalog->is_applicable();

		// Assert
		$this->assertTrue( $applicable );
	}

	public function test_is_applicable__returns_false_when_filter_returns_false() {
		// Arrange
		add_filter( self::IS_APPLICABLE_FILTER, '__return_false' );

		// Act
		$applicable = $this->ard_catalog->is_applicable();

		// Assert
		$this->assertFalse( $applicable );
	}

	public function test_is_applicable__returns_false_when_physical_ai_catalog_exists() {
		// Arrange
		$directory         = ABSPATH . '.well-known';
		$file_path         = $directory . '/ai-catalog.json';
		$created_directory = ! is_dir( $directory ) && wp_mkdir_p( $directory );

		try {
			file_put_contents( $file_path, '{"entries":[]}' );

			// Act
			$applicable = $this->ard_catalog->is_applicable();

			// Assert
			$this->assertFalse( $applicable );
		} finally {
			if ( file_exists( $file_path ) ) {
				unlink( $file_path );
			}
			if ( $created_directory ) {
				rmdir( $directory );
			}
		}
	}

	public function test_build_identifier__omits_site_path_for_root_site() {
		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		$this->assertSame( 'urn:air:' . $this->get_host() . ':llms-txt:document', $identifier );
	}

	public function test_build_identifier__includes_site_path_for_subdirectory_site() {
		// Arrange
		$filter = static fn() => 'https://example.com/site-a';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:example.com:site-a/llms-txt:document', $identifier );
	}

	public function test_build_identifier__preserves_path_segments_with_slashes() {
		// Arrange
		$filter = static fn() => 'https://example.com/team/docs';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:example.com:team/docs/llms-txt:document', $identifier );
	}

	public function test_build_identifier__distinguishes_slashed_vs_hyphenated_paths() {
		$filter_slashed = static fn() => 'https://example.com/team/docs';
		$filter_hyphenated = static fn() => 'https://example.com/team-docs';

		add_filter( 'home_url', $filter_slashed );
		$identifier_slashed = Ard_Catalog::build_identifier( 'document', 'llms-txt' );
		remove_filter( 'home_url', $filter_slashed );

		add_filter( 'home_url', $filter_hyphenated );
		$identifier_hyphenated = Ard_Catalog::build_identifier( 'document', 'llms-txt' );
		remove_filter( 'home_url', $filter_hyphenated );

		$this->assertSame( 'urn:air:example.com:team/docs/llms-txt:document', $identifier_slashed );
		$this->assertSame( 'urn:air:example.com:team-docs/llms-txt:document', $identifier_hyphenated );
		$this->assertNotSame( $identifier_slashed, $identifier_hyphenated );
	}

	public function test_build_identifier__distinguishes_slashed_vs_hyphenated_paths_for_skills() {
		$filter_slashed = static fn() => 'https://example.com/team/docs';
		$filter_hyphenated = static fn() => 'https://example.com/team-docs';

		add_filter( 'home_url', $filter_slashed );
		$identifier_slashed = Ard_Catalog::build_identifier( 'skills', 'agent-skills' );
		remove_filter( 'home_url', $filter_slashed );

		add_filter( 'home_url', $filter_hyphenated );
		$identifier_hyphenated = Ard_Catalog::build_identifier( 'skills', 'agent-skills' );
		remove_filter( 'home_url', $filter_hyphenated );

		$this->assertSame( 'urn:air:example.com:team/docs/agent-skills:skills', $identifier_slashed );
		$this->assertSame( 'urn:air:example.com:team-docs/agent-skills:skills', $identifier_hyphenated );
		$this->assertNotSame( $identifier_slashed, $identifier_hyphenated );
	}

	public function test_build_identifier__distinguishes_paths_that_differ_only_by_case_or_spacing() {
		// Arrange
		$filter_spaced = static fn() => 'https://example.com/Team%20Docs';
		$filter_hyphenated = static fn() => 'https://example.com/team-docs';

		// Act
		add_filter( 'home_url', $filter_spaced );
		$identifier_spaced = Ard_Catalog::build_identifier( 'document', 'llms-txt' );
		remove_filter( 'home_url', $filter_spaced );

		add_filter( 'home_url', $filter_hyphenated );
		$identifier_hyphenated = Ard_Catalog::build_identifier( 'document', 'llms-txt' );
		remove_filter( 'home_url', $filter_hyphenated );

		// Assert
		$this->assertNotSame( $identifier_spaced, $identifier_hyphenated );
	}

	public function test_build_identifier__sanitizes_special_characters_per_segment() {
		// Arrange
		$filter = static fn() => 'https://example.com/café/über-docs';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:example.com:caf%C3%A9/%C3%BCber-docs/llms-txt:document', $identifier );
	}

	public function test_build_identifier__handles_ipv4_address() {
		// Arrange
		$filter = static fn() => 'http://192.168.1.100';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:192.168.1.100:llms-txt:document', $identifier );
	}

	public function test_build_identifier__handles_ipv6_address() {
		// Arrange
		$filter = static fn() => 'http://[2001:db8::1]';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:2001-db8--1:llms-txt:document', $identifier );
	}

	public function test_build_identifier__drops_port_from_host() {
		// Arrange
		$filter = static fn() => 'http://example.com:8080';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:example.com:llms-txt:document', $identifier );
	}

	public function test_is_valid_identifier__accepts_urn_air_with_kind() {
		// Arrange
		$identifier = 'urn:air:example.com:llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertTrue( $valid );
	}

	public function test_is_valid_identifier__accepts_urn_air_without_kind() {
		// Arrange
		$identifier = 'urn:air:example.com:llms-txt';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertTrue( $valid );
	}

	public function test_is_valid_identifier__accepts_multi_segment_name_joined_with_slashes() {
		// Arrange
		$identifier = 'urn:air:example.com:team/docs/llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertTrue( $valid );
	}

	public function test_is_valid_identifier__accepts_percent_encoded_characters() {
		// Arrange
		$identifier = 'urn:air:example.com:caf%C3%A9/%C3%BCber-docs/llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertTrue( $valid );
	}

	public function test_is_valid_identifier__accepts_ipv6_style_dashed_publisher() {
		// Arrange
		$identifier = 'urn:air:2001-db8--1:llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertTrue( $valid );
	}

	public function test_is_valid_identifier__rejects_wrong_prefix() {
		// Arrange
		$identifier = 'urn:uuid:example.com:llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_is_valid_identifier__rejects_missing_publisher() {
		// Arrange
		$identifier = 'urn:air::llms-txt:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_is_valid_identifier__rejects_missing_name() {
		// Arrange
		$identifier = 'urn:air:example.com';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_is_valid_identifier__rejects_empty_name_segment() {
		// Arrange
		$identifier = 'urn:air:example.com::document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_is_valid_identifier__rejects_disallowed_characters() {
		// Arrange
		$identifier = 'urn:air:example.com:has space:document';

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_is_valid_identifier__rejects_trailing_newline() {
		// Arrange
		$identifier = "urn:air:example.com:llms-txt:document\n";

		// Act
		$valid = Ard_Catalog::is_valid_identifier( $identifier );

		// Assert
		$this->assertFalse( $valid );
	}

	public function test_build_identifier__normalizes_underscore_host_to_schema_safe_publisher() {
		// Arrange
		$filter = static fn() => 'https://my_site.local';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );
		$content = $this->invoke_generate_content();

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:my-site.local:llms-txt:document', $identifier );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $identifier ) );
		$this->assertContains( $identifier, array_column( $content['entries'], 'identifier' ) );
	}

	public function test_build_identifier__punycodes_unicode_host_via_intl() {
		if ( ! function_exists( 'idn_to_ascii' ) ) {
			$this->markTestSkipped( 'intl idn_to_ascii is not available.' );
		}

		// Arrange
		$filter = static fn() => 'https://Bücher.DE';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:xn--bcher-kva.de:llms-txt:document', $identifier );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $identifier ) );
	}

	public function test_build_identifier__punycodes_unicode_host_via_idna_encoder_fallback() {
		// Arrange
		$filter = static fn() => 'https://Bücher.DE';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Testable_Ard_Catalog_Without_Intl::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:xn--bcher-kva.de:llms-txt:document', $identifier );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $identifier ) );
	}

	public function test_build_identifier__long_unicode_label_does_not_fatal_and_stays_schema_valid() {
		// Arrange
		$long_label = str_repeat( 'ü', 58 );
		$filter = static fn() => 'https://' . $long_label . '.de';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Testable_Ard_Catalog_Without_Intl::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $identifier ) );
		$this->assertMatchesRegularExpression( '/^urn:air:[a-z0-9.-]+:llms-txt:document$/', $identifier );
	}

	public function test_build_identifier__falls_back_to_localhost_when_host_unparsable() {
		// Arrange
		$filter = static fn() => 'http:///path';
		add_filter( 'home_url', $filter );

		// Act
		$identifier = Ard_Catalog::build_identifier( 'document', 'llms-txt' );

		// Assert
		remove_filter( 'home_url', $filter );
		$this->assertSame( 'urn:air:localhost:llms-txt:document', $identifier );
		$this->assertTrue( Ard_Catalog::is_valid_identifier( $identifier ) );
	}

	public function test_generate_content__keeps_entry_when_identifier_is_array() {
		// Arrange
		$custom_entry = [
			'identifier'  => [ 'not', 'a', 'string' ],
			'displayName' => 'Broken identifier',
			'type'        => 'application/json',
			'url'         => trailingslashit( home_url() ) . 'broken.json',
		];
		add_filter( self::ENTRIES_FILTER, static function ( array $entries ) use ( $custom_entry ) {
			$entries[] = $custom_entry;

			return $entries;
		} );
		$this->setExpectedIncorrectUsage( Ard_Catalog::class . '::generate_content' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertContains( $custom_entry, $content['entries'] );
	}

	public function test_generate_content__keeps_entry_when_identifier_is_int() {
		// Arrange
		$custom_entry = [
			'identifier'  => 12345,
			'displayName' => 'Int identifier',
			'type'        => 'application/json',
			'url'         => trailingslashit( home_url() ) . 'int.json',
		];
		add_filter( self::ENTRIES_FILTER, static function ( array $entries ) use ( $custom_entry ) {
			$entries[] = $custom_entry;

			return $entries;
		} );
		$this->setExpectedIncorrectUsage( Ard_Catalog::class . '::generate_content' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertContains( $custom_entry, $content['entries'] );
	}

	public function test_generate_content__keeps_entry_when_identifier_is_null() {
		// Arrange
		$custom_entry = [
			'identifier'  => null,
			'displayName' => 'Null identifier',
			'type'        => 'application/json',
			'url'         => trailingslashit( home_url() ) . 'null.json',
		];
		add_filter( self::ENTRIES_FILTER, static function ( array $entries ) use ( $custom_entry ) {
			$entries[] = $custom_entry;

			return $entries;
		} );
		$this->setExpectedIncorrectUsage( Ard_Catalog::class . '::generate_content' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertContains( $custom_entry, $content['entries'] );
	}

	public function test_generate_content__keeps_non_array_entry_without_fatal() {
		// Arrange
		$custom_entry = (object) [
			'identifier'  => 'urn:air:example.com:custom:mcp',
			'displayName' => 'Object entry',
			'type'        => 'application/json',
			'url'         => trailingslashit( home_url() ) . 'object.json',
		];
		add_filter( self::ENTRIES_FILTER, static function ( array $entries ) use ( $custom_entry ) {
			$entries[] = $custom_entry;

			return $entries;
		} );
		$this->setExpectedIncorrectUsage( Ard_Catalog::class . '::generate_content' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertContains( $custom_entry, $content['entries'] );
	}

	public function test_is_applicable__returns_false_when_physical_catalog_exists_in_public_home_directory() {
		// Arrange
		$home_filter = static fn() => 'https://example.com';
		$wp_directory = basename( untrailingslashit( ABSPATH ) );
		$site_filter = static fn() => 'https://example.com/' . $wp_directory;
		add_filter( 'home_url', $home_filter );
		add_filter( 'site_url', $site_filter );
		$public_root = trailingslashit( dirname( untrailingslashit( ABSPATH ) ) );
		$directory   = $public_root . '.well-known';
		$file_path   = $directory . '/ard.json';
		$created     = ! is_dir( $directory ) && wp_mkdir_p( $directory );

		try {
			file_put_contents( $file_path, '{"entries":[]}' );

			// Act
			$applicable = $this->ard_catalog->is_applicable();

			// Assert
			$this->assertFalse( $applicable );
		} finally {
			remove_filter( 'home_url', $home_filter );
			remove_filter( 'site_url', $site_filter );
			if ( file_exists( $file_path ) ) {
				unlink( $file_path );
			}
			if ( $created ) {
				rmdir( $directory );
			}
		}
	}

	public function test_generate_content__includes_openapi_entry_when_publishable() {
		// Arrange: Make OpenAPI publishable
		add_filter( 'pre_option_permalink_structure', static function () {
			return '/%postname%/';
		} );
		add_filter( 'pre_http_request', static function ( $preempt, $args, $url ) {
			if ( strpos( $url, rest_url( 'wp/v2/posts' ) ) !== false ) {
				return [
					'response' => [ 'code' => 200 ],
					'body'     => '[]',
				];
			}
			return $preempt;
		}, 10, 3 );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$entries = $this->index_entries_by_identifier( $content['entries'] );
		$openapi_identifier = 'urn:air:' . $this->get_host() . ':openapi:api';
		$this->assertArrayHasKey( $openapi_identifier, $entries );
		$this->assertSame( 'OpenAPI', $entries[ $openapi_identifier ]['displayName'] );
		$this->assertStringContainsString( '/openapi.json', $entries[ $openapi_identifier ]['url'] );

		remove_all_filters( 'pre_option_permalink_structure' );
		remove_all_filters( 'pre_http_request' );
	}

	public function test_generate_content__omits_openapi_entry_when_not_publishable() {
		// Arrange: Make OpenAPI unpublishable by setting plain permalinks
		add_filter( 'pre_option_permalink_structure', static function () {
			return '';
		} );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$entries = $this->index_entries_by_identifier( $content['entries'] );
		$openapi_identifier = 'urn:air:' . $this->get_host() . ':openapi:api';
		$this->assertArrayNotHasKey( $openapi_identifier, $entries );

		remove_all_filters( 'pre_option_permalink_structure' );
	}

	public function test_generate_content__omits_poppy_entry_when_poppy_is_disabled_without_http() {
		// Arrange
		$poppy_http_requests = 0;
		add_filter( 'pre_http_request', static function ( $preempt, $args, $url ) use ( &$poppy_http_requests ) {
			if ( false !== strpos( $url, '/.well-known/oauth-protected-resource' )
				|| false !== strpos( $url, '/.well-known/oauth-authorization-server' ) ) {
				$poppy_http_requests++;
			}

			return $preempt;
		}, 10, 3 );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$this->assertArrayNotHasKey( $this->poppy_identifier(), $entries );
		$this->assertSame( 0, $poppy_http_requests );
	}

	public function test_generate_content__includes_poppy_entry_when_enabled_and_applicable() {
		// Arrange
		$this->enable_poppy_for_https_root();
		$home = trailingslashit( home_url() );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$identifier = $this->poppy_identifier();
		$this->assertArrayHasKey( $identifier, $entries );
		$this->assertSame( 'Poppy (Personal Agent Protocol)', $entries[ $identifier ]['displayName'] );
		$this->assertSame( 'application/json', $entries[ $identifier ]['type'] );
		$this->assertSame(
			$home . ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' ) . Poppy_Json::SLUG,
			$entries[ $identifier ]['url']
		);
		$this->assertSame(
			'Personal Agent Protocol (PAP 1.0) discovery document describing organization identity, web access, and agent-facing APIs.',
			$entries[ $identifier ]['description']
		);
		$this->assertSame( Ard_Catalog::POPPY_REPRESENTATIVE_QUERIES, $entries[ $identifier ]['representativeQueries'] );
	}

	public function test_generate_content__omits_poppy_entry_when_enabled_but_not_https() {
		// Arrange
		update_option( 'home', 'http://example.org' );
		update_option( 'siteurl', 'http://example.org' );
		$this->settings->set_server_value(
			Agent_Ready_Settings::MODULE_AGENT_DISCOVERY,
			Agent_Ready_Settings::POPPY_ENABLED_KEY,
			true
		);

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$this->assertArrayNotHasKey( $this->poppy_identifier(), $entries );
	}

	public function test_generate_content__omits_poppy_entry_when_enabled_on_subdirectory() {
		// Arrange
		update_option( 'home', 'https://example.org/blog' );
		update_option( 'siteurl', 'https://example.org/blog' );
		$this->settings->set_server_value(
			Agent_Ready_Settings::MODULE_AGENT_DISCOVERY,
			Agent_Ready_Settings::POPPY_ENABLED_KEY,
			true
		);

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertStringNotContainsString( 'poppy:profile', wp_json_encode( $content ) );
	}

	public function test_generate_content__omits_poppy_entry_when_is_applicable_filter_is_false() {
		// Arrange
		$this->enable_poppy_for_https_root();
		add_filter( 'elementor/agents/poppy/is_applicable', '__return_false' );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$this->assertArrayNotHasKey( $this->poppy_identifier(), $entries );
	}

	public function test_generate_content__omits_poppy_entry_on_oauth_conflict() {
		// Arrange
		$this->enable_poppy_for_https_root();
		add_filter( 'elementor/agents/link_headers/emit_mcp_card', '__return_true' );
		add_filter( 'elementor/agents/oauth_authorization_server/is_applicable', '__return_true' );

		// Act
		$entries = $this->index_entries_by_identifier( $this->invoke_generate_content()['entries'] );

		// Assert
		$this->assertArrayNotHasKey( $this->poppy_identifier(), $entries );

		remove_all_filters( 'elementor/agents/link_headers/emit_mcp_card' );
		remove_all_filters( 'elementor/agents/oauth_authorization_server/is_applicable' );
	}

	public function test_generate_content__host_display_name_matches_seo_organization_name() {
		// Arrange
		add_filter( 'pre_option_active_plugins', static fn() => [ Organization_Identity::YOAST_PLUGIN ] );
		update_option( Organization_Identity::YOAST_TITLES_OPTION, [
			'company_or_person' => 'company',
			'company_name'      => 'Catalog Org',
		] );
		$poppy = new Poppy_Json( $this->settings, $this->module );

		// Act
		$content = $this->invoke_generate_content();
		$poppy_document = $poppy->generate_content();

		// Assert
		$this->assertSame( 'Catalog Org', $content['host']['displayName'] );
		$this->assertSame( $poppy_document['organization']['name'], $content['host']['displayName'] );
	}

	public function test_generate_content__host_display_name_falls_back_to_blogname() {
		// Act
		$content = $this->invoke_generate_content();
		$poppy = new Poppy_Json( $this->settings, $this->module );
		$poppy_document = $poppy->generate_content();

		// Assert
		$this->assertSame( get_bloginfo( 'name' ), $content['host']['displayName'] );
		$this->assertSame( $poppy_document['organization']['name'], $content['host']['displayName'] );
	}

	public function test_generate_content__host_identifier_is_did_web_for_hostname() {
		// Arrange
		update_option( 'home', 'https://example.org' );
		update_option( 'siteurl', 'https://example.org' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertSame( 'did:web:example.org', $content['host']['identifier'] );
	}

	public function test_generate_content__host_identifier_omitted_for_ip_host() {
		// Arrange
		update_option( 'home', 'https://192.168.1.50' );
		update_option( 'siteurl', 'https://192.168.1.50' );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertArrayHasKey( 'displayName', $content['host'] );
		$this->assertArrayNotHasKey( 'identifier', $content['host'] );
	}

	public function test_get_cache_ttl__uses_default_when_poppy_is_disabled() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, Agent_Ready_Settings::POPPY_ENABLED_KEY, false );

		// Act
		$ttl = $this->invoke_get_cache_ttl();

		// Assert
		$this->assertSame( Abstract_Well_Known_Endpoint::CACHE_TTL, $ttl );
	}

	public function test_get_cache_ttl__matches_poppy_when_poppy_is_enabled() {
		// Arrange
		$this->enable_poppy_for_https_root();

		// Act
		$ttl = $this->invoke_get_cache_ttl();

		// Assert
		$this->assertSame( Poppy_Json::CACHE_TTL_SECONDS, $ttl );
	}

	public function test_get_cache_ttl__shortens_when_poppy_issuer_guard_is_in_progress() {
		// Arrange
		$this->enable_poppy_for_https_root();
		set_transient(
			Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY,
			[ 'domain' => 'example.org' ],
			Poppy_Issuer_Guard::LOCK_TTL
		);

		// Act
		$ttl = $this->invoke_get_cache_ttl();

		// Assert
		$this->assertSame( Poppy_Issuer_Guard::LOCK_TTL, $ttl );
	}

	private function enable_poppy_for_https_root(): void {
		update_option( 'home', 'https://example.org' );
		update_option( 'siteurl', 'https://example.org' );
		$this->settings->set_server_value(
			Agent_Ready_Settings::MODULE_AGENT_DISCOVERY,
			Agent_Ready_Settings::POPPY_ENABLED_KEY,
			true
		);
		add_filter( 'pre_http_request', static function () {
			return [
				'headers'  => [],
				'body'     => '',
				'response' => [
					'code'    => 404,
					'message' => 'Not Found',
				],
				'cookies'  => [],
				'filename' => null,
			];
		}, 10, 3 );
		delete_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );
		delete_transient( Poppy_Issuer_Guard::LOCK_TRANSIENT_KEY );
	}

	private function poppy_identifier(): string {
		return 'urn:air:' . $this->get_host() . ':poppy:profile';
	}

	private function get_host(): string {
		return (string) wp_parse_url( home_url(), PHP_URL_HOST );
	}

	private function index_entries_by_identifier( array $entries ): array {
		return array_column( $entries, null, 'identifier' );
	}

	private function invoke_generate_content(): array {
		$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
		$method->setAccessible( true );

		return $method->invoke( $this->ard_catalog );
	}

	private function invoke_get_cache_ttl(): int {
		$method = new \ReflectionMethod( Ard_Catalog::class, 'get_cache_ttl' );
		$method->setAccessible( true );

		return (int) $method->invoke( $this->ard_catalog );
	}
}
