<?php

namespace Elementor\Testing\Modules\Ai;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\Ai\Angie_Session_Token;
use Elementor\Modules\Ai\Module;
use Elementor\Modules\Ai\Preferences;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Angie_Session_Token extends Elementor_Test_Base {

	const TOKEN = 'header.payload.signature';

	const EXPIRES_AT = '2026-12-07T12:15:00.000Z';

	const APP_ID = 'elementor-editor-core';

	private $ai_app_mock;

	private $original_connect;

	public function setUp(): void {
		parent::setUp();

		$this->ai_app_mock = $this->getMockBuilder( '\Elementor\Modules\Ai\Connect\Ai' )
			->disableOriginalConstructor()
			->setMethods( [ 'is_connected', 'get_angie_session_token' ] )
			->getMock();

		$this->original_connect = Plugin::$instance->common->get_component( 'connect' );

		$connect_mock = $this->getMockBuilder( \Elementor\Core\Common\Modules\Connect\Module::class )
			->setMethods( [ 'get_app' ] )
			->getMock();
		$connect_mock->method( 'get_app' )->willReturn( $this->ai_app_mock );

		Plugin::$instance->common->add_component( 'connect', $connect_mock );
	}

	private function create_request(): \WP_REST_Request {
		$request = new \WP_REST_Request( 'POST', '/elementor/v1/angie/session-token' );
		$request->set_param( 'app_id', self::APP_ID );

		return $request;
	}

	public function tearDown(): void {
		Plugin::$instance->common->add_component( 'connect', $this->original_connect );

		$this->reset_ai_gating_state();

		parent::tearDown();
	}

	private function reset_ai_gating_state(): void {
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
		delete_user_meta( get_current_user_id(), Module::AI_USER_DISABLED_META_KEY );
		delete_user_option( get_current_user_id(), Preferences::ENABLE_AI );
		delete_option( Experiments_Manager::OPTION_PREFIX . 'container' );
		Plugin::$instance->experiments->set_feature_default_state( 'container', Experiments_Manager::STATE_ACTIVE );
	}

	public function test_should_return_only_token_and_expires_at_when_upstream_succeeds() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->with( self::APP_ID )->willReturn( [
			'token' => self::TOKEN,
			'expiresAt' => self::EXPIRES_AT,
			'extra' => 'ignored',
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertInstanceOf( \WP_REST_Response::class, $response );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( [ 'token' => self::TOKEN, 'expiresAt' => self::EXPIRES_AT ], $response->get_data() );
	}

	public function test_should_return_user_and_credits_when_upstream_includes_them() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [
			'token' => self::TOKEN,
			'expiresAt' => self::EXPIRES_AT,
			'user' => [
				'id' => '42',
				'email' => 'user@example.com',
				'secret' => 'ignored',
			],
			'credits' => [
				'used' => 10,
				'quota' => 100,
				'percentage' => 10,
				'plan' => 'one',
				'upgradeUrl' => 'https://my.elementor.com/upgrade-angie/',
				'ctaText' => 'Upgrade your plan',
				'secret' => 'ignored',
			],
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertSame( [
			'token' => self::TOKEN,
			'expiresAt' => self::EXPIRES_AT,
			'user' => [
				'id' => '42',
				'email' => 'user@example.com',
			],
			'credits' => [
				'used' => 10,
				'quota' => 100,
				'percentage' => 10,
				'plan' => 'one',
				'upgradeUrl' => 'https://my.elementor.com/upgrade-angie/',
				'ctaText' => 'Upgrade your plan',
			],
		], $response->get_data() );
	}

	public function test_should_return_tokenless_response_with_credits_when_quota_is_exhausted() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [
			'token' => null,
			'expiresAt' => null,
			'user' => [
				'id' => '42',
				'email' => 'user@example.com',
			],
			'credits' => [
				'used' => 100,
				'quota' => 100,
				'plan' => 'one',
				'upgradeUrl' => 'https://my.elementor.com/upgrade-one/',
				'ctaText' => 'Upgrade your plan',
			],
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertInstanceOf( \WP_REST_Response::class, $response );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( [
			'token' => null,
			'expiresAt' => null,
			'user' => [
				'id' => '42',
				'email' => 'user@example.com',
			],
			'credits' => [
				'used' => 100,
				'quota' => 100,
				'plan' => 'one',
				'upgradeUrl' => 'https://my.elementor.com/upgrade-one/',
				'ctaText' => 'Upgrade your plan',
			],
		], $response->get_data() );
	}

	public function test_should_return_502_when_token_is_null_without_credits() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [
			'token' => null,
			'expiresAt' => null,
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertWPError( $response );
		$this->assertSame( 502, $response->get_error_data()['status'] );
	}

	public function test_should_return_502_when_token_is_null_with_junk_only_credits() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [
			'token' => null,
			'expiresAt' => null,
			'credits' => [
				'unknown' => 1,
			],
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertWPError( $response );
		$this->assertSame( 502, $response->get_error_data()['status'] );
	}

	public function test_should_pass_through_tokenless_response_without_a_cta_url() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [
			'token' => null,
			'expiresAt' => null,
			'credits' => [
				'used' => 100,
				'quota' => 100,
				'plan' => 'one',
			],
		] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertInstanceOf( \WP_REST_Response::class, $response );
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( [
			'token' => null,
			'expiresAt' => null,
			'credits' => [
				'used' => 100,
				'quota' => 100,
				'plan' => 'one',
			],
		], $response->get_data() );
	}

	public function test_should_return_401_when_user_is_not_connected() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( false );
		$this->ai_app_mock->expects( $this->never() )->method( 'get_angie_session_token' );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertWPError( $response );
		$this->assertSame( 'elementor_angie_not_connected', $response->get_error_code() );
		$this->assertSame( 401, $response->get_error_data()['status'] );
	}

	/**
	 * @dataProvider upstream_error_provider
	 */
	public function test_should_map_upstream_status_when_upstream_fails( $upstream_code, int $expected_status ) {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn(
			new \WP_Error( $upstream_code, 'session_token_signer_not_configured' )
		);

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertWPError( $response );
		$this->assertSame( 'elementor_angie_session_token_failed', $response->get_error_code() );
		$this->assertSame( $expected_status, $response->get_error_data()['status'] );
		$this->assertSame( 'session_token_signer_not_configured', $response->get_error_data()['reason'] );
	}

	public function upstream_error_provider(): array {
		return [
			'bad request passes through' => [ 400, 400 ],
			'unauthorized passes through' => [ 401, 401 ],
			'forbidden passes through' => [ 403, 403 ],
			'rate limited passes through' => [ 429, 429 ],
			'unavailable passes through' => [ 503, 503 ],
			'server error becomes bad gateway' => [ 500, 502 ],
			'transport error becomes bad gateway' => [ 'http_request_failed', 502 ],
		];
	}

	public function test_should_return_502_when_upstream_response_is_malformed() {
		// Arrange.
		$this->ai_app_mock->method( 'is_connected' )->willReturn( true );
		$this->ai_app_mock->method( 'get_angie_session_token' )->willReturn( [ 'token' => self::TOKEN ] );

		// Act.
		$response = ( new Angie_Session_Token() )->handle_request( $this->create_request() );

		// Assert.
		$this->assertWPError( $response );
		$this->assertSame( 502, $response->get_error_data()['status'] );
	}

	public function test_should_reject_app_id_when_it_does_not_match_the_pattern() {
		// Act.
		$results = array_map( [ Angie_Session_Token::class, 'is_valid_app_id' ], [ self::APP_ID, 'Bad App!', '', str_repeat( 'a', 65 ) ] );

		// Assert.
		$this->assertSame( [ true, false, false, false ], $results );
	}

	public function test_has_permission__grants_access_when_ai_is_enabled_for_admin() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$result = ( new Angie_Session_Token() )->has_permission();

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_has_permission__denies_when_user_lacks_edit_posts() {
		// Arrange.
		$this->act_as_subscriber();

		// Act.
		$result = ( new Angie_Session_Token() )->has_permission();

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_has_permission__denies_with_403_when_ai_is_disabled_generally() {
		// Arrange.
		$this->act_as_admin();
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );

		// Act.
		$result = ( new Angie_Session_Token() )->has_permission();

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_angie_ai_disabled', $result->get_error_code() );
		$this->assertSame( 403, $result->get_error_data()['status'] );
	}

	public function test_has_permission__denies_with_403_when_ai_is_blocked_by_site() {
		// Arrange.
		$this->act_as_admin();
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );

		// Act.
		$result = ( new Angie_Session_Token() )->has_permission();

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_angie_ai_blocked_by_site', $result->get_error_code() );
		$this->assertSame( 403, $result->get_error_data()['status'] );
	}

	public function test_has_permission__denies_with_403_when_user_has_opted_out_of_ai() {
		// Arrange.
		$this->act_as_admin();
		update_user_meta( get_current_user_id(), Module::AI_USER_DISABLED_META_KEY, true );

		// Act.
		$result = ( new Angie_Session_Token() )->has_permission();

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_angie_ai_user_disabled', $result->get_error_code() );
		$this->assertSame( 403, $result->get_error_data()['status'] );
	}
}
