<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\Logger\Logger;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Lets the editor run the legacy converter on elements it already holds: the list of classic widget types
 * it can convert, and the conversion of one or more elements, the same code path template insert uses.
 */
class Legacy_Converter_Rest_Api {
	const NAMESPACE = 'elementor/v1';
	const BASE = 'legacy-converter';

	public function register_hooks(): void {
		add_action( 'rest_api_init', fn() => $this->register_routes() );
	}

	private function register_routes(): void {
		register_rest_route( self::NAMESPACE, '/' . self::BASE . '/types', [
			[
				'methods' => \WP_REST_Server::READABLE,
				'callback' => fn() => $this->get_types(),
				'permission_callback' => fn() => $this->can_convert(),
			],
		] );

		register_rest_route( self::NAMESPACE, '/' . self::BASE . '/convert', [
			[
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => fn( \WP_REST_Request $request ) => $this->convert( $request ),
				'permission_callback' => fn() => $this->can_convert(),
				'args' => [
					'elements' => [
						'type' => 'array',
						'required' => true,
					],
				],
			],
		] );
	}

	private function can_convert(): bool {
		return Legacy_Converter_Integration::is_active() && current_user_can( 'edit_posts' );
	}

	private function get_types(): \WP_REST_Response {
		return new \WP_REST_Response( [
			'data' => Legacy_Converter::make()->get_legacy_types(),
		] );
	}

	private function convert( \WP_REST_Request $request ) {
		$elements = $request->get_param( 'elements' );

		if ( ! is_array( $elements ) || empty( $elements ) ) {
			return new \WP_Error( 'invalid_elements', __( 'The "elements" parameter must be a list of elements.', 'elementor' ), [ 'status' => 400 ] );
		}

		try {
			$result = Legacy_Converter::make()->convert( $elements );
		} catch ( \Throwable $e ) {
			Logger::warning( 'Legacy element conversion failed: ' . $e->getMessage(), [
				'file' => $e->getFile(),
				'line' => $e->getLine(),
			] );

			return new \WP_Error( 'conversion_failed', __( 'The element could not be converted.', 'elementor' ), [ 'status' => 500 ] );
		}

		return new \WP_REST_Response( [ 'data' => $result ] );
	}
}
