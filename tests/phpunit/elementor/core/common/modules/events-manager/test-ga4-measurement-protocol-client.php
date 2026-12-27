<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Common\Modules\EventsManager;

use Elementor\Core\Common\Modules\EventsManager\Ga4_Measurement_Protocol_Client;
use Elementor\Core\Common\Modules\EventsManager\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Ga4_Measurement_Protocol_Client extends Elementor_Test_Base {

	private $captured = null;

	public function setUp(): void {
		parent::setUp();

		$this->captured = null;

		add_filter( 'pre_http_request', function ( $preempt, $args, $url ) {
			$this->captured = [
				'url' => $url,
				'args' => $args,
			];

			return [
				'response' => [ 'code' => 200 ],
				'headers' => [],
				'body' => '',
			];
		}, 10, 3 );
	}

	private function with_api_secret( string $secret ): void {
		add_filter( 'elementor/events/ga4/api_secret', fn() => $secret );
	}

	private function with_measurement_id( string $measurement_id ): void {
		add_filter( 'elementor/events/ga4/measurement_id', fn() => $measurement_id );
	}

	private function sample_event(): array {
		return [
			'name' => 'page_view',
			'params' => [
				'section' => 'elementor account',
				'step' => 1,
			],
		];
	}

	public function test_send_is_a_noop_without_an_api_secret() {
		// Arrange - no api_secret filter, so the default empty constant stands.
		// Act
		$result = Ga4_Measurement_Protocol_Client::send( 'client-123', [ $this->sample_event() ] );

		// Assert
		$this->assertFalse( $result );
		$this->assertNull( $this->captured );
	}

	public function test_send_is_a_noop_without_a_client_id() {
		// Arrange
		$this->with_api_secret( 'secret-abc' );

		// Act
		$result = Ga4_Measurement_Protocol_Client::send( '', [ $this->sample_event() ] );

		// Assert
		$this->assertFalse( $result );
		$this->assertNull( $this->captured );
	}

	public function test_send_is_a_noop_without_events() {
		// Arrange
		$this->with_api_secret( 'secret-abc' );

		// Act
		$result = Ga4_Measurement_Protocol_Client::send( 'client-123', [] );

		// Assert
		$this->assertFalse( $result );
		$this->assertNull( $this->captured );
	}

	public function test_send_posts_to_the_measurement_protocol_with_id_and_secret_in_the_query() {
		// Arrange
		$this->with_api_secret( 'secret-abc' );
		$this->with_measurement_id( 'G-TEST123' );

		// Act
		Ga4_Measurement_Protocol_Client::send( 'client-123', [ $this->sample_event() ] );

		// Assert
		$this->assertNotNull( $this->captured );
		$this->assertStringStartsWith( Module::GA4_MP_HOST . Module::GA4_MP_PATH, $this->captured['url'] );

		$query = [];
		parse_str( (string) wp_parse_url( $this->captured['url'], PHP_URL_QUERY ), $query );

		$this->assertEquals( 'G-TEST123', $query['measurement_id'] );
		$this->assertEquals( 'secret-abc', $query['api_secret'] );
	}

	public function test_send_builds_the_body_and_dispatches_without_blocking() {
		// Arrange
		$this->with_api_secret( 'secret-abc' );

		// Act
		Ga4_Measurement_Protocol_Client::send( 'client-123', [ $this->sample_event() ], [
			'user_id' => 'user-7',
			'ip_override' => '203.0.113.9',
		] );

		// Assert
		$body = json_decode( $this->captured['args']['body'], true );

		$this->assertEquals( 'client-123', $body['client_id'] );
		$this->assertEquals( 'user-7', $body['user_id'] );
		$this->assertEquals( '203.0.113.9', $body['ip_override'] );
		$this->assertCount( 1, $body['events'] );
		$this->assertEquals( 'page_view', $body['events'][0]['name'] );
		$this->assertFalse( $this->captured['args']['blocking'] );
		$this->assertEquals( 'application/json', $this->captured['args']['headers']['content-type'] );
	}

	public function test_measurement_id_defaults_to_production_when_not_provisioned() {
		// Arrange - secret present, no measurement_id override.
		$this->with_api_secret( 'secret-abc' );

		// Act
		Ga4_Measurement_Protocol_Client::send( 'client-123', [ $this->sample_event() ] );

		// Assert
		$query = [];
		parse_str( (string) wp_parse_url( $this->captured['url'], PHP_URL_QUERY ), $query );

		$this->assertEquals( Module::GA4_DEFAULT_MEASUREMENT_ID, $query['measurement_id'] );
	}

	public function test_body_omits_user_id_and_ip_when_not_provided() {
		// Arrange
		$this->with_api_secret( 'secret-abc' );

		// Act
		Ga4_Measurement_Protocol_Client::send( 'client-123', [ $this->sample_event() ] );

		// Assert
		$body = json_decode( $this->captured['args']['body'], true );

		$this->assertArrayNotHasKey( 'user_id', $body );
		$this->assertArrayNotHasKey( 'ip_override', $body );
	}
}
