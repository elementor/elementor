<?php

namespace Elementor\Modules\WidgetsLibrary;

use Elementor\Core\Utils\Api\Error_Builder;
use Elementor\Core\Utils\Api\Response_Builder;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widgets_Library_REST_API {
	const API_NAMESPACE = 'elementor/v1';
	const API_BASE = 'widgets-library';
	const CONSENT_PATH = '/consent';
	const ERROR_CATALOG_UNAVAILABLE = 'widgets_library_catalog_unavailable';
	const ERROR_CONSENT_REQUIRED = 'widgets_library_consent_required';

	private Catalog $catalog;
	private Version_Picker $version_picker;
	private Consent $consent;

	public function __construct( Catalog $catalog, Version_Picker $version_picker, Consent $consent ) {
		$this->catalog = $catalog;
		$this->version_picker = $version_picker;
		$this->consent = $consent;
	}

	public function register_hooks(): void {
		add_action( 'rest_api_init', fn () => $this->register_routes() );
	}

	private function register_routes(): void {
		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE, [
			[
				'methods' => \WP_REST_Server::READABLE,
				'callback' => fn ( \WP_REST_Request $request ) => $this->get_widgets( $request->get_param( 'retry' ) ),
				'permission_callback' => fn () => current_user_can( 'edit_posts' ),
				'args' => [
					'retry' => [
						'type' => 'boolean',
						'default' => false,
					],
				],
			],
		] );

		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE . self::CONSENT_PATH, [
			[
				'methods' => \WP_REST_Server::CREATABLE,
				'callback' => fn () => $this->give_consent(),
				'permission_callback' => fn () => current_user_can( 'edit_posts' ),
			],
		] );
	}

	private function give_consent(): \WP_REST_Response {
		$this->consent->give();

		return Response_Builder::make()->build();
	}

	private function get_widgets( bool $is_retry ) {
		if ( ! $this->consent->is_given() ) {
			return Error_Builder::make( self::ERROR_CONSENT_REQUIRED, \WP_Http::FORBIDDEN )
				->set_message( __( 'Agree to load content from Elementor to use the widgets library.', 'elementor' ) )
				->build();
		}

		$widgets = $this->catalog->get_widgets( $is_retry );

		if ( null === $widgets ) {
			return Error_Builder::make( self::ERROR_CATALOG_UNAVAILABLE, \WP_Http::SERVICE_UNAVAILABLE )
				->set_message( __( 'The widgets library is not available right now. Try again later.', 'elementor' ) )
				->build();
		}

		$supported_widgets = array_filter( $widgets, fn ( array $widget ) => null !== $this->version_picker->pick( $widget['versions'] ) );

		return Response_Builder::make( array_values( array_map( fn ( array $widget ) => $this->build_list_item( $widget ), $supported_widgets ) ) )->build();
	}

	private function build_list_item( array $widget ): array {
		return [
			'id' => sanitize_text_field( $widget['id'] ),
			'title' => sanitize_text_field( $widget['title'] ),
			'description' => sanitize_textarea_field( $widget['description'] ),
			'keywords' => array_values( array_map( 'sanitize_text_field', $widget['keywords'] ) ),
			'categories' => array_values( array_map( 'sanitize_text_field', $widget['categories'] ) ),
			'added_at' => sanitize_text_field( $widget['added_at'] ),
			'images' => array_values( array_map( fn ( string $path ) => esc_url_raw( Catalog::BASE_URL . $path ), $widget['images'] ) ),
			'required_version' => sanitize_text_field( $this->version_picker->get_required_version( $widget['versions'] ) ),
		];
	}
}
