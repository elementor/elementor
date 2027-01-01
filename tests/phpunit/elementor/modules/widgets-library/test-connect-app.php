<?php

namespace Elementor\Testing\Modules\WidgetsLibrary;

use Elementor\Modules\WidgetsLibrary\Connect\Widgets_Library;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Connect_App extends Elementor_Test_Base {
	public function test_download_link__requests_signed_url_from_connect_api() {
		// Arrange.
		$requested_url = null;
		$requested_method = null;

		$mock = function ( $preempt, $args, $url ) use ( &$requested_url, &$requested_method ) {
			$requested_url = $url;
			$requested_method = $args['method'] ?? null;

			return [
				'response' => [ 'code' => \WP_Http::OK ],
				'body' => wp_json_encode( [
					'download_link' => 'https://storage.googleapis.com/editor-widgets-library-prod/v1/pricing-card/1.0.1.zip?X-Goog-Signature=abc',
				] ),
			];
		};

		add_filter( 'pre_http_request', $mock, 10, 3 );

		try {
			$app = new Widgets_Library();

			// Act.
			$result = $app->download_link( 'pricing-card', '1.0.1' );
		} finally {
			remove_filter( 'pre_http_request', $mock, 10 );
		}

		// Assert.
		$this->assertSame( 'GET', $requested_method );
		$this->assertSame( 'https://my.elementor.com/api/connect/v1/widgets-library/pricing-card/1.0.1/download-link', $requested_url );
		$this->assertSame( [
			'download_link' => 'https://storage.googleapis.com/editor-widgets-library-prod/v1/pricing-card/1.0.1.zip?X-Goog-Signature=abc',
		], $result );
	}
}
