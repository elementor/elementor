<?php

namespace Elementor\Testing\Modules\Ai\Connect;

use Elementor\Core\Common\Modules\Connect\Apps\Common_App;
use Elementor\Core\Utils\Http;
use Elementor\Modules\Ai\Connect\Ai;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Ai extends Elementor_Test_Base {

	const APP_ID = 'elementor-editor-core';

	private $original_common_data;

	public function setUp(): void {
		parent::setUp();

		$this->original_common_data = $this->get_common_data();
		$this->set_common_data( null );
	}

	public function tearDown(): void {
		$this->set_common_data( $this->original_common_data );

		parent::tearDown();
	}

	public function test_get_angie_session_token__does_not_disconnect_credentials_on_upstream_401() {
		// Arrange - a connected Ai app whose upstream returns 401 for the session exchange.
		$ai = $this->create_connected_ai_app( [
			'access_token' => 'header.payload.signature',
			'access_token_secret' => 'shared-secret',
		] );

		$this->mock_http( $ai, $this->build_401_response() );

		// Act.
		$result = $ai->get_angie_session_token( self::APP_ID );

		// Assert - the exchange surfaces a 401 but the connect credentials survive.
		$this->assertWPError( $result );
		$this->assertSame( 401, (int) $result->get_error_code() );
		$this->assertTrue( $ai->is_connected() );
		$this->assertSame( 'header.payload.signature', $ai->get( 'access_token' ) );
	}

	private function create_connected_ai_app( array $data ): Ai {
		$ai = ( new \ReflectionClass( Ai::class ) )->newInstanceWithoutConstructor();

		$this->set_common_data( $data );

		return $ai;
	}

	private function mock_http( Ai $ai, $response ): void {
		$http_mock = $this->getMockBuilder( Http::class )
			->setMethods( [ 'request_with_fallback' ] )
			->getMock();
		$http_mock->method( 'request_with_fallback' )->willReturn( $response );

		$http_property = new \ReflectionProperty( \Elementor\Core\Common\Modules\Connect\Apps\Base_App::class, 'http' );
		$http_property->setAccessible( true );
		$http_property->setValue( $ai, $http_mock );
	}

	private function build_401_response() {
		return [
			'response' => [
				'code' => 401,
				'message' => 'Unauthorized',
			],
			'body' => wp_json_encode( [
				'code' => 401,
				'message' => 'Unauthorized',
			] ),
		];
	}

	private function get_common_data() {
		$reflection = new \ReflectionProperty( Common_App::class, 'common_data' );
		$reflection->setAccessible( true );

		return $reflection->getValue();
	}

	private function set_common_data( $value ): void {
		$reflection = new \ReflectionProperty( Common_App::class, 'common_data' );
		$reflection->setAccessible( true );
		$reflection->setValue( null, $value );
	}
}
