<?php

namespace Elementor\Testing\Modules\Interactions\Code_Effects;

use Elementor\Modules\Interactions\Code_Effects\Code_Effect_Post_Type;
use Elementor\Modules\Interactions\Code_Effects\Code_Effects_REST_API;
use Elementor\Modules\Interactions\Code_Effects\Code_Effects_Repository;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Code_Effects_Rest_Api extends Elementor_Test_Base {
	public function setUp(): void {
		parent::setUp();

		global $wp_rest_server;

		$wp_rest_server = new \WP_REST_Server();

		( new Code_Effects_REST_API() )->register_hooks();

		do_action( 'rest_api_init' );

		( new Code_Effect_Post_Type() )->register_post_type();
	}

	public function tearDown(): void {
		parent::tearDown();

		$this->delete_all_code_effect_posts();
	}

	public function test_create_and_get__returns_entity_shape() {
		$user_id = self::factory()->user->create( [ 'role' => 'administrator' ] );
		wp_set_current_user( $user_id );

		if ( is_multisite() ) {
			grant_super_admin( $user_id );
		}

		$create_request = new \WP_REST_Request( 'POST', '/elementor/v1/code-effects' );
		$create_request->set_header( 'Content-Type', 'application/json' );
		$create_request->set_body( wp_json_encode( [
			'name' => 'Pulse',
			'code' => '() => {}',
			'fx_version' => 1,
			'scope' => Code_Effects_Repository::SCOPE_GLOBAL,
		] ) );

		$create_response = rest_do_request( $create_request );

		$this->assertSame( 201, $create_response->get_status() );

		$id = $create_response->get_data()['data']['id'];

		$get_request = new \WP_REST_Request( 'GET', '/elementor/v1/code-effects/' . $id );
		$get_response = rest_do_request( $get_request );

		$this->assertSame( 200, $get_response->get_status() );
		$this->assertSame( 'Pulse', $get_response->get_data()['data']['name'] );
		$this->assertSame( md5( '() => {}' ), $get_response->get_data()['data']['hash'] );
	}

	private function delete_all_code_effect_posts(): void {
		$post_ids = get_posts( [
			'post_type' => Code_Effect_Post_Type::CPT,
			'post_status' => 'any',
			'posts_per_page' => -1,
			'fields' => 'ids',
		] );

		foreach ( $post_ids as $post_id ) {
			wp_delete_post( (int) $post_id, true );
		}
	}
}