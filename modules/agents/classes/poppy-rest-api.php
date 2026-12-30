<?php

namespace Elementor\Modules\Agents\Classes;

use Elementor\Core\Utils\Api\Response_Builder;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Status;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Poppy_Rest_Api {

	const API_NAMESPACE = 'elementor/v1';

	const ROUTE = '/agents-ready/poppy';

	private Poppy_Status $status;

	private ?Poppy_Json $poppy_json;

	public function __construct( Poppy_Status $status, ?Poppy_Json $poppy_json = null ) {
		$this->status     = $status;
		$this->poppy_json = $poppy_json;
	}

	public function register_hooks(): void {
		add_action( 'rest_api_init', [ $this, 'register_routes' ] );
	}

	public function register_routes(): void {
		register_rest_route( self::API_NAMESPACE, self::ROUTE, [
			'methods'             => \WP_REST_Server::READABLE,
			'callback'            => [ $this, 'get_status' ],
			'permission_callback' => fn() => current_user_can( 'manage_options' ),
		] );
	}

	public function get_status(): \WP_REST_Response {
		if ( $this->poppy_json instanceof Poppy_Json ) {
			$this->poppy_json->flush_issuer_guard_cache();
		}

		$document = $this->status->get_document();

		return Response_Builder::make( [
			'status'   => $this->status->resolve( true, $document ),
			'document' => $document,
			'fileUrl'  => $this->status->get_file_url(),
		] )->build();
	}
}
