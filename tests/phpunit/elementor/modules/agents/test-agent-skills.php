<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Agent_Skills;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Agent_Skills extends Elementor_Test_Base {

	const SKILLS_FILTER = 'elementor/agents/agent_skills/index_entries';

	const VALID_DIGEST = 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

	private Agent_Skills $endpoint;

	public function setUp(): void {
		parent::setUp();

		$this->endpoint = new Agent_Skills();
	}

	public function tearDown(): void {
		remove_all_filters( self::SKILLS_FILTER );
		parent::tearDown();
	}

	public function test_get_well_known_slug__is_rfc_index_path() {
		// Assert
		$this->assertSame( Agent_Skills::INDEX_SLUG, $this->endpoint->get_well_known_slug() );
	}

	public function test_get_content_type__is_application_json() {
		// Assert
		$this->assertSame( 'application/json', $this->endpoint->get_content_type() );
	}

	public function test_is_applicable__is_true_without_mcp() {
		// Assert
		$this->assertTrue( $this->endpoint->is_applicable() );
	}

	public function test_generate_content__returns_empty_rfc_index_by_default() {
		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertSame( Agent_Skills::SCHEMA_URI, $content['$schema'] );
		$this->assertSame( [], $content['skills'] );
		$this->assertArrayNotHasKey( 'schema_version', $content );
		$this->assertArrayNotHasKey( 'mcp_endpoint', $content );
		$this->assertArrayNotHasKey( 'auth', $content );
		$this->assertArrayNotHasKey( 'total', $content );
	}

	public function test_generate_content__includes_valid_filter_entry() {
		// Arrange
		$skill = $this->valid_skill( 'site-overview' );
		add_filter( self::SKILLS_FILTER, static function () use ( $skill ) {
			return [ $skill ];
		} );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertCount( 1, $content['skills'] );
		$this->assertSame( $skill, $content['skills'][0] );
	}

	public function test_generate_content__drops_invalid_filter_entries() {
		// Arrange
		$valid = $this->valid_skill( 'valid-skill' );
		add_filter( self::SKILLS_FILTER, static function () use ( $valid ) {
			return [
				$valid,
				[ 'name' => 'missing-fields' ],
				[
					'name'        => 'bad-type',
					'type'        => 'tool',
					'description' => 'Invalid type.',
					'url'         => '/.well-known/agent-skills/bad-type/SKILL.md',
					'digest'      => self::VALID_DIGEST,
				],
				[
					'name'        => 'bad-digest',
					'type'        => Agent_Skills::TYPE_SKILL_MD,
					'description' => 'Invalid digest.',
					'url'         => '/.well-known/agent-skills/bad-digest/SKILL.md',
					'digest'      => 'md5:deadbeef',
				],
				[
					'name'        => 'bad-url',
					'type'        => Agent_Skills::TYPE_SKILL_MD,
					'description' => 'Invalid URL.',
					'url'         => 'not a url',
					'digest'      => self::VALID_DIGEST,
				],
				'not-an-array',
			];
		} );

		// Act
		$content = $this->invoke_generate_content();

		// Assert
		$this->assertSame( [ $valid ], $content['skills'] );
	}

	public function test_has_skills__reflects_validated_filter_output() {
		// Assert
		$this->assertFalse( $this->endpoint->has_skills() );

		// Arrange
		$skill = $this->valid_skill( 'present-skill' );
		add_filter( self::SKILLS_FILTER, static function () use ( $skill ) {
			return [ $skill ];
		} );

		// Assert
		$this->assertTrue( $this->endpoint->has_skills() );
	}

	public function test_router__registers_legacy_redirect_for_old_path() {
		// Arrange
		$settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$settings->ensure_option_exists();
		$settings->activate();
		$router = new Well_Known_Router( $settings );
		$router->register_endpoint( $this->endpoint );

		// Act
		$location = $router->get_legacy_redirect_location( Agent_Skills::LEGACY_SLUG );

		// Assert
		$this->assertSame(
			trailingslashit( home_url() ) . '.well-known/' . Agent_Skills::INDEX_SLUG,
			$location
		);
		$this->assertNull( $router->get_legacy_redirect_location( 'unknown' ) );
	}

	public function test_router__legacy_path_issues_301_redirect() {
		// Arrange
		$settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$settings->ensure_option_exists();
		$settings->activate();
		$router = new Well_Known_Router( $settings );
		$router->register_endpoint( $this->endpoint );

		$redirect = null;
		$status = null;
		add_filter( 'wp_redirect', static function ( $location, $redirect_status ) use ( &$redirect, &$status ) {
			$redirect = $location;
			$status = $redirect_status;

			return false;
		}, 10, 2 );

		$_SERVER['REQUEST_URI'] = '/.well-known/agent-skills';

		// Act
		ob_start();
		$router->maybe_handle();
		ob_end_clean();

		// Cleanup
		remove_all_filters( 'wp_redirect' );

		// Assert
		$this->assertSame( 301, $status );
		$this->assertSame(
			trailingslashit( home_url() ) . '.well-known/' . Agent_Skills::INDEX_SLUG,
			$redirect
		);
	}

	/**
	 * @return array{name: string, type: string, description: string, url: string, digest: string}
	 */
	private function valid_skill( string $name ): array {
		return [
			'name'        => $name,
			'type'        => Agent_Skills::TYPE_SKILL_MD,
			'description' => 'A public skill for agents.',
			'url'         => '/.well-known/agent-skills/' . $name . '/SKILL.md',
			'digest'      => self::VALID_DIGEST,
		];
	}

	private function invoke_generate_content(): array {
		$method = new \ReflectionMethod( Agent_Skills::class, 'generate_content' );
		$method->setAccessible( true );

		return $method->invoke( $this->endpoint );
	}
}
