<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Classes\Poppy_Rest_Api;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Poppy_Rest_Api extends Elementor_Test_Base {

	const ROUTE = '/' . Poppy_Rest_Api::API_NAMESPACE . Poppy_Rest_Api::ROUTE;

	public function setUp(): void {
		parent::setUp();

		delete_option( Agent_Ready_Settings::OPTION );

		new Module();

		$settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$settings->ensure_option_exists();
		$settings->activate();
		$settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, Agent_Ready_Settings::POPPY_ENABLED_KEY, false );

		do_action( 'rest_api_init' );
	}

	public function tearDown(): void {
		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function test_get_status__forbidden_for_a_user_who_cannot_manage_options() {
		// Arrange
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'editor' ] ) );

		// Act
		$response = rest_get_server()->dispatch( new \WP_REST_Request( 'GET', self::ROUTE ) );

		// Assert
		$this->assertSame( 403, $response->get_status() );
	}

	public function test_get_status__returns_the_status_the_document_and_the_file_url_for_an_admin() {
		// Arrange
		$this->act_as_admin();

		// Act
		$response = rest_get_server()->dispatch( new \WP_REST_Request( 'GET', self::ROUTE ) );
		$data     = $response->get_data()['data'];

		// Assert
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( 'off', $data['status']['state'] );
		$this->assertSame( '1.0', $data['document']['protocol_version'] );
		$this->assertSame( home_url( '/.well-known/poppy.json' ), $data['fileUrl'] );
	}
}
