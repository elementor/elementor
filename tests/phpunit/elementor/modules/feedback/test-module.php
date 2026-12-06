<?php
namespace Elementor\Testing\Modules\Feedback;

use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Module extends Elementor_Test_Base {

	const SUBMIT_ROUTE = '/elementor/v1/feedback/submit';

	public function setUp(): void {
		parent::setUp();

		global $wp_rest_server;

		$wp_rest_server = new \WP_REST_Server();

		do_action( 'rest_api_init' );
	}

	public function test_submit__fails_for_non_logged_in_user() {
		// Arrange
		wp_set_current_user( 0 );

		// Act
		$response = $this->submit_feedback();

		// Assert
		$this->assertSame( \WP_Http::UNAUTHORIZED, $response->get_status() );
	}

	public function test_submit__fails_for_subscriber() {
		// Arrange
		$this->act_as_subscriber();

		// Act
		$response = $this->submit_feedback();

		// Assert
		$this->assertSame( \WP_Http::FORBIDDEN, $response->get_status() );
	}

	private function submit_feedback(): \WP_REST_Response {
		$request = new \WP_REST_Request( 'POST', self::SUBMIT_ROUTE );
		$request->set_body_params( [
			'subject' => 'Subject',
			'description' => 'Description',
		] );

		return rest_do_request( $request );
	}
}
