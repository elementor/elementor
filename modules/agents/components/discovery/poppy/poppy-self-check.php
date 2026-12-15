<?php

namespace Elementor\Modules\Agents\Components\Discovery\Poppy;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Poppy_Self_Check {

	const RESULT_OK = 'ok';

	const RESULT_REDIRECTED = 'redirected';

	const RESULT_CACHE_SERVING_HTML = 'cache_serving_html';

	const RESULT_STALE_CACHE = 'stale_cache';

	const RESULT_UNREACHABLE = 'unreachable';

	const RESULT_UNEXPECTED_STATUS = 'unexpected_status';

	const REQUEST_TIMEOUT = 5;

	const MAX_RESPONSE_BYTES = 102400;

	const HTTP_OK = 200;

	const HTTP_REDIRECT_MIN = 300;

	const HTTP_REDIRECT_MAX = 399;

	public function run( string $url, array $expected_document ): string {
		$response = wp_remote_get( $url, [
			'timeout'             => self::REQUEST_TIMEOUT,
			'redirection'         => 0,
			'limit_response_size' => self::MAX_RESPONSE_BYTES,
			'sslverify'           => apply_filters( 'https_local_ssl_verify', false ),
		] );

		if ( is_wp_error( $response ) ) {
			return self::RESULT_UNREACHABLE;
		}

		$status = (int) wp_remote_retrieve_response_code( $response );

		if ( $status >= self::HTTP_REDIRECT_MIN && $status <= self::HTTP_REDIRECT_MAX ) {
			return self::RESULT_REDIRECTED;
		}

		$body = wp_remote_retrieve_body( $response );

		if ( $this->is_html( $response, $body ) ) {
			return self::RESULT_CACHE_SERVING_HTML;
		}

		if ( self::HTTP_OK !== $status ) {
			return self::RESULT_UNEXPECTED_STATUS;
		}

		return $this->matches_document( $body, $expected_document ) ? self::RESULT_OK : self::RESULT_STALE_CACHE;
	}

	private function is_html( array $response, string $body ): bool {
		$content_type = (string) wp_remote_retrieve_header( $response, 'content-type' );

		return false !== stripos( $content_type, 'text/html' ) || 0 === strpos( ltrim( $body ), '<' );
	}

	private function matches_document( string $body, array $expected_document ): bool {
		$expected = json_decode( (string) wp_json_encode( $expected_document ), true );

		return json_decode( $body, true ) === $expected;
	}
}
