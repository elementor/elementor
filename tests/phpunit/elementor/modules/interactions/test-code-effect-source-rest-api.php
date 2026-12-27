<?php

use Elementor\Modules\Interactions\Code_Effect_Source_Rest_API;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Source_Rest_API extends Elementor_Test_Base {
	const CODE = '({ element }) => element';

	public function setUp(): void {
		parent::setUp();

		global $wp_rest_server;
		$wp_rest_server = null;
		( new Code_Effect_Source_Rest_API() )->register_hooks();
		rest_get_server();
	}

	public function tearDown(): void {
		global $wp_rest_server;
		$wp_rest_server = null;

		parent::tearDown();
	}

	private function request_code( string $hash ): WP_REST_Response {
		$route = '/' . Code_Effect_Source_Rest_API::API_NAMESPACE . '/' . Code_Effect_Source_Rest_API::API_BASE . '/' . $hash;

		return rest_do_request( new WP_REST_Request( WP_REST_Server::READABLE, $route ) );
	}

	public function test_get_code__returns_the_code_to_a_user_who_can_edit_posts() {
		// Arrange.
		$this->act_as_admin();
		$hash = Code_Effect_Source_Store::put( self::CODE );

		// Act.
		$response = $this->request_code( $hash );

		// Assert.
		$this->assertSame( WP_Http::OK, $response->get_status() );
		$this->assertSame( self::CODE, ( (array) $response->get_data()['data'] )['code'] );
	}

	public function test_get_code__is_forbidden_to_a_user_who_cannot_edit_posts() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'subscriber' ] ) );

		// Act.
		$response = $this->request_code( $hash );

		// Assert.
		$this->assertSame( WP_Http::FORBIDDEN, $response->get_status() );
	}

	public function test_get_code__is_unauthorized_to_a_guest() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		wp_set_current_user( 0 );

		// Act.
		$response = $this->request_code( $hash );

		// Assert.
		$this->assertSame( WP_Http::UNAUTHORIZED, $response->get_status() );
	}

	public function test_get_code__is_not_found_for_an_unknown_hash() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$response = $this->request_code( Code_Effect_Source_Store::hash_for( 'never stored' ) );

		// Assert.
		$this->assertSame( WP_Http::NOT_FOUND, $response->get_status() );
	}
}
