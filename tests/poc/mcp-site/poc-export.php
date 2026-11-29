<?php
add_action( 'rest_api_init', function () {
	register_rest_route( 'poc/v1', '/data/(?P<id>\d+)', [
		'methods' => 'GET',
		'permission_callback' => fn() => current_user_can( 'manage_options' ),
		'callback' => fn( $r ) => rest_ensure_response( [ 'raw' => get_post_meta( (int) $r['id'], '_elementor_data', true ), 'link' => get_permalink( (int) $r['id'] ) ] ),
	] );
} );
add_action( 'rest_api_init', function () {
	register_rest_route( 'poc/v1', '/run', [
		'methods' => 'POST',
		'permission_callback' => fn() => current_user_can( 'manage_options' ),
		'callback' => function ( $r ) {
			$ability = wp_get_ability( $r['ability'] );
			if ( ! $ability ) {
				return new WP_Error( 'no_ability', 'unknown ' . $r['ability'], [ 'status' => 404 ] );
			}
			$result = $ability->execute( $r['input'] ?? [] );
			return is_wp_error( $result ) ? $result : rest_ensure_response( $result );
		},
	] );
} );
