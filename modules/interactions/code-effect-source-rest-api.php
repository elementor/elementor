<?php

namespace Elementor\Modules\Interactions;

use Elementor\Core\Utils\Api\Response_Builder;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Source_Rest_API {
	const API_NAMESPACE = 'elementor/v1';
	const API_BASE = 'code-effects';

	public function register_hooks(): void {
		add_action( 'rest_api_init', fn () => $this->register_routes() );
	}

	private function register_routes(): void {
		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE . '/(?P<hash>[0-9a-f]{64})', [
			[
				'methods' => \WP_REST_Server::READABLE,
				'callback' => fn ( \WP_REST_Request $request ) => $this->get_code( (string) $request['hash'] ),
				'permission_callback' => fn () => current_user_can( 'edit_posts' ),
				'args' => [
					'hash' => [
						'validate_callback' => [ Code_Ref_Prop_Type::class, 'is_valid_hash' ],
					],
				],
			],
		] );
	}

	private function get_code( string $hash ) {
		$code = Code_Effect_Source_Store::get( $hash );

		if ( null === $code ) {
			return new \WP_Error( 'code_effect_not_found', esc_html__( 'Code effect source not found.', 'elementor' ), [ 'status' => \WP_Http::NOT_FOUND ] );
		}

		return Response_Builder::make( [ 'code' => $code ] )->build();
	}
}
