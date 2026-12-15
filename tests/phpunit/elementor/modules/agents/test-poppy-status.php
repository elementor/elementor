<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Self_Check;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Status;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Poppy_Status extends Elementor_Test_Base {

	const HTTPS_HOME = 'https://example.org';

	private Agent_Ready_Settings $settings;

	private Poppy_Json $poppy_json;

	public function setUp(): void {
		parent::setUp();

		Module::reset_physical_file_cache();

		delete_option( Agent_Ready_Settings::OPTION );

		$this->set_site_address( self::HTTPS_HOME );

		$this->settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->poppy_json = new Poppy_Json( $this->settings, new Module() );
	}

	public function tearDown(): void {
		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function test_resolve__off_by_default() {
		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_OFF, $status['state'] );
	}

	public function test_resolve__not_applicable_when_agent_discovery_is_off() {
		// Arrange
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', false );

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_NOT_APPLICABLE, $status['state'] );
		$this->assertSame( Poppy_Status::REASON_DISCOVERY_OFF, $status['reason'] );
	}

	public function test_resolve__not_applicable_for_a_subdirectory_install() {
		// Arrange
		$this->set_site_address( self::HTTPS_HOME . '/blog' );

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_NOT_APPLICABLE, $status['state'] );
		$this->assertSame( Poppy_Json::REASON_SUBDIRECTORY_INSTALL, $status['reason'] );
	}

	public function test_resolve__error_for_an_http_site_once_poppy_is_on() {
		// Arrange
		$this->set_site_address( 'http://example.org' );
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_ERROR, $status['state'] );
		$this->assertSame( Poppy_Json::REASON_NOT_HTTPS, $status['reason'] );
		$this->assertNotSame( '', $status['message'] );
	}

	public function test_resolve__off_for_an_http_site_while_poppy_is_off() {
		// Arrange
		$this->set_site_address( 'http://example.org' );

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_OFF, $status['state'] );
	}

	public function test_resolve__live_without_verification_when_poppy_is_on() {
		// Arrange
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_CACHE_SERVING_HTML )->resolve();

		// Assert
		$this->assertSame( Poppy_Status::STATE_LIVE, $status['state'] );
	}

	public function test_resolve__live_when_the_self_check_passes() {
		// Arrange
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_OK )->resolve( true );

		// Assert
		$this->assertSame( Poppy_Status::STATE_LIVE, $status['state'] );
	}

	/**
	 * @dataProvider provide_self_check_errors
	 */
	public function test_resolve__error_when_the_self_check_finds_a_problem( string $result ) {
		// Arrange
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( $result )->resolve( true );

		// Assert
		$this->assertSame( Poppy_Status::STATE_ERROR, $status['state'] );
		$this->assertSame( $result, $status['reason'] );
	}

	public function test_resolve__unknown_when_the_file_cannot_be_reached() {
		// Arrange
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_UNREACHABLE )->resolve( true );

		// Assert
		$this->assertSame( Poppy_Status::STATE_UNKNOWN, $status['state'] );
	}

	public function test_resolve__unknown_when_the_file_request_is_blocked_with_an_error() {
		// Arrange
		$this->turn_poppy_on();

		// Act
		$status = $this->create_status( Poppy_Self_Check::RESULT_UNEXPECTED_STATUS )->resolve( true );

		// Assert
		$this->assertSame( Poppy_Status::STATE_UNKNOWN, $status['state'] );
	}

	public function provide_self_check_errors(): array {
		return [
			'redirect'     => [ Poppy_Self_Check::RESULT_REDIRECTED ],
			'html'         => [ Poppy_Self_Check::RESULT_CACHE_SERVING_HTML ],
			'stale cache'  => [ Poppy_Self_Check::RESULT_STALE_CACHE ],
		];
	}

	private function create_status( string $self_check_result ): Poppy_Status {
		$self_check = $this->createMock( Poppy_Self_Check::class );
		$self_check->method( 'run' )->willReturn( $self_check_result );

		return new Poppy_Status( $this->settings, $this->poppy_json, $self_check );
	}

	private function turn_poppy_on(): void {
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, Agent_Ready_Settings::POPPY_ENABLED_KEY, true );
	}

	private function set_site_address( string $address ): void {
		update_option( 'home', $address );
		update_option( 'siteurl', $address );
	}
}
