<?php
namespace Elementor\Modules\Ai\Connect;

use Elementor\Core\Common\Modules\Connect\Apps\Library;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Ai extends Library {
	const API_URL = 'https://my.elementor.com/api/v2/ai/';

	const SESSION_EXCHANGE_ENDPOINT = 'session/connect-exchange';

	const SESSION_EXCHANGE_API_URL = 'https://my.elementor.com/api/v1/builder/';

	public function get_title() {
		return esc_html__( 'AI', 'elementor' );
	}

	protected function get_api_url() {
		return static::API_URL . '/';
	}

	protected function get_generated_urls( $endpoint ) {
		if ( self::SESSION_EXCHANGE_ENDPOINT === $endpoint ) {
			return [ trailingslashit( static::SESSION_EXCHANGE_API_URL ) . $endpoint ];
		}

		return parent::get_generated_urls( $endpoint );
	}

	/**
	 * @param array $event_data {
	 *     @type string $name
	 *     @type array $data
	 *     @type array $client {
	 *         @type string $name
	 *         @type string $version
	 *         @type string $session_id
	 *     }
	 * }
	 */
	public function send_event( array $event_data ): void {
		$this->ai_request(
			'POST',
			'client-events/events',
			[
				'payload' => $event_data,
				'api_version' => ELEMENTOR_VERSION,
				'site_lang' => get_bloginfo( 'language' ),
			]
		);
	}

	public function get_angie_session_token( string $app_id ) {
		return $this->ai_request(
			'POST',
			self::SESSION_EXCHANGE_ENDPOINT,
			[ 'appId' => $app_id ],
			[ 'disconnect_on_401' => false ]
		);
	}

	private function ai_request( $method, $endpoint, $body, array $options = [] ) {
		return $this->http_request(
			$method,
			$endpoint,
			[
				'timeout' => 100,
				'headers' => [
					'x-elementor-ai-version' => '2',
					'Content-Type' => 'application/json',
				],
				'body' => wp_json_encode( $body ),
			],
			array_merge(
				[
					'return_type' => static::HTTP_RETURN_TYPE_ARRAY,
					'with_error_data' => true,
				],
				$options
			)
		);
	}

	protected function init() {}
}
