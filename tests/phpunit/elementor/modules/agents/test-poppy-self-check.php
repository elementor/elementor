<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Self_Check;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Poppy_Self_Check extends Elementor_Test_Base {

	const URL = 'https://example.org/.well-known/poppy.json';

	const DOCUMENT = [
		'protocol_version' => '1.0',
		'organization'     => [
			'name'   => 'Example',
			'domain' => 'example.org',
		],
	];

	public function tearDown(): void {
		remove_all_filters( 'pre_http_request' );

		parent::tearDown();
	}

	public function test_run__ok_when_the_served_file_matches_the_document() {
		// Arrange
		$this->mock_response( 200, 'application/json', wp_json_encode( self::DOCUMENT ) );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_OK, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__redirected_when_the_url_redirects() {
		// Arrange
		$this->mock_response( 301, 'text/html', '' );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_REDIRECTED, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__cache_serving_html_when_a_page_is_returned() {
		// Arrange
		$this->mock_response( 200, 'text/html; charset=UTF-8', '<!doctype html><html></html>' );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_CACHE_SERVING_HTML, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__stale_cache_when_the_served_file_differs() {
		// Arrange
		$this->mock_response( 200, 'application/json', wp_json_encode( [ 'protocol_version' => '0.9' ] ) );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_STALE_CACHE, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__unexpected_status_when_the_file_is_blocked_with_an_error() {
		// Arrange
		$this->mock_response( 403, 'application/json', '{}' );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_UNEXPECTED_STATUS, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__unexpected_status_when_an_html_error_page_is_returned() {
		// Arrange
		$this->mock_response( 403, 'text/html; charset=UTF-8', '<!doctype html><html></html>' );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_UNEXPECTED_STATUS, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	public function test_run__unreachable_when_the_request_fails() {
		// Arrange
		add_filter( 'pre_http_request', fn() => new \WP_Error( 'http_request_failed', 'blocked' ) );

		// Act & Assert
		$this->assertSame( Poppy_Self_Check::RESULT_UNREACHABLE, ( new Poppy_Self_Check() )->run( self::URL, self::DOCUMENT ) );
	}

	private function mock_response( int $status, string $content_type, string $body ): void {
		add_filter( 'pre_http_request', fn() => [
			'headers'  => [ 'content-type' => $content_type ],
			'body'     => $body,
			'response' => [
				'code'    => $status,
				'message' => '',
			],
			'cookies'  => [],
			'filename' => null,
		] );
	}
}
