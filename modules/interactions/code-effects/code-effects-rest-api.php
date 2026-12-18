<?php

namespace Elementor\Modules\Interactions\Code_Effects;

use Elementor\Core\Utils\Api\Error_Builder;
use Elementor\Core\Utils\Api\Response_Builder;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effects_REST_API {
	const API_NAMESPACE = 'elementor/v1';
	const API_BASE = 'code-effects';

	private Code_Effects_Repository $repository;

	public function __construct() {
		$this->repository = Code_Effects_Repository::make();
	}

	public function register_hooks() {
		add_action( 'rest_api_init', fn() => $this->register_routes() );
	}

	private function register_routes() {
		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE, [
			[
				'methods' => 'GET',
				'callback' => fn( $request ) => $this->route_wrapper( fn() => $this->all( $request ) ),
				'permission_callback' => fn() => current_user_can( 'edit_posts' ),
				'args' => [
					'document_id' => [
						'type' => 'integer',
						'required' => false,
					],
				],
			],
			[
				'methods' => 'POST',
				'callback' => fn( $request ) => $this->route_wrapper( fn() => $this->create( $request ) ),
				'permission_callback' => fn() => current_user_can( 'unfiltered_html' ),
			],
		] );

		register_rest_route( self::API_NAMESPACE, '/' . self::API_BASE . '/(?P<id>[\w-]+)', [
			[
				'methods' => 'GET',
				'callback' => fn( $request ) => $this->route_wrapper( fn() => $this->get_one( $request ) ),
				'permission_callback' => fn() => current_user_can( 'edit_posts' ),
			],
			[
				'methods' => 'PUT',
				'callback' => fn( $request ) => $this->route_wrapper( fn() => $this->update( $request ) ),
				'permission_callback' => fn() => current_user_can( 'unfiltered_html' ),
			],
			[
				'methods' => 'DELETE',
				'callback' => fn( $request ) => $this->route_wrapper( fn() => $this->delete( $request ) ),
				'permission_callback' => fn() => current_user_can( 'unfiltered_html' ),
			],
		] );
	}

	private function all( \WP_REST_Request $request ) {
		$document_id = $request->get_param( 'document_id' );
		$document_id = is_numeric( $document_id ) ? (int) $document_id : null;

		return Response_Builder::make( $this->repository->all( $document_id ) )->build();
	}

	private function get_one( \WP_REST_Request $request ) {
		$entity = $this->repository->get( (string) $request->get_param( 'id' ) );

		if ( ! $entity ) {
			return Error_Builder::make( 'not_found' )
				->set_status( 404 )
				->set_message( 'Code effect not found.' )
				->build();
		}

		return Response_Builder::make( $entity )->build();
	}

	private function create( \WP_REST_Request $request ) {
		try {
			$document_id = $request->get_param( 'document_id' );
			$document_id = is_numeric( $document_id ) ? (int) $document_id : null;
			$entity = $this->repository->create( $request->get_json_params() ?? [], $document_id );

			return Response_Builder::make( $entity )->set_status( 201 )->build();
		} catch ( \InvalidArgumentException $e ) {
			return $this->invalid_request( $e->getMessage() );
		} catch ( \RuntimeException $e ) {
			return $this->server_error();
		}
	}

	private function update( \WP_REST_Request $request ) {
		try {
			$entity = $this->repository->update( (string) $request->get_param( 'id' ), $request->get_json_params() ?? [] );

			return Response_Builder::make( $entity )->build();
		} catch ( \InvalidArgumentException $e ) {
			if ( 'not_found' === $e->getMessage() ) {
				return Error_Builder::make( 'not_found' )
					->set_status( 404 )
					->set_message( 'Code effect not found.' )
					->build();
			}

			return $this->invalid_request( $e->getMessage() );
		} catch ( \RuntimeException $e ) {
			return $this->server_error();
		}
	}

	private function delete( \WP_REST_Request $request ) {
		if ( ! $this->repository->delete( (string) $request->get_param( 'id' ) ) ) {
			return Error_Builder::make( 'not_found' )
				->set_status( 404 )
				->set_message( 'Code effect not found.' )
				->build();
		}

		return Response_Builder::make( [ 'deleted' => true ] )->build();
	}

	private function invalid_request( string $code ) {
		return Error_Builder::make( $code )
			->set_status( 400 )
			->set_message( 'Invalid code effect data.' )
			->build();
	}

	private function server_error() {
		return Error_Builder::make( 'persist_failed' )
			->set_status( 500 )
			->set_message( __( 'Something went wrong', 'elementor' ) )
			->build();
	}

	private function route_wrapper( callable $callback ) {
		try {
			return $callback();
		} catch ( \Throwable $e ) {
			return $this->server_error();
		}
	}
}
