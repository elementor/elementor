<?php

namespace Elementor\Core\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Woocommerce_Coming_Soon {

	const BYPASS_CAPABILITY = 'manage_woocommerce';

	const STORE_PAGES = [ 'shop', 'cart', 'checkout', 'coming_soon' ];

	public static function is_enabled(): bool {
		return function_exists( 'wc_get_page_id' ) && 'yes' === get_option( 'woocommerce_coming_soon' );
	}

	public static function is_whole_site_hidden(): bool {
		return self::is_enabled() && 'yes' !== get_option( 'woocommerce_store_pages_only' );
	}

	public static function is_hidden_from_current_user( \WP_Post $post ): bool {
		return self::is_hidden_from_public( $post )
			&& ! current_user_can( self::BYPASS_CAPABILITY )
			&& ! apply_filters( 'woocommerce_coming_soon_exclude', false );
	}

	public static function is_hidden_from_public( \WP_Post $post ): bool {
		return self::is_enabled() && ( self::is_whole_site_hidden() || self::is_store_page( $post ) );
	}

	private static function is_store_page( \WP_Post $post ): bool {
		if ( 'product' === $post->post_type || in_array( $post->ID, self::get_store_page_ids(), true ) ) {
			return true;
		}

		$is_extension_store_page = apply_filters( 'woocommerce_is_extension_store_page', false, get_permalink( $post ) );

		return filter_var( $is_extension_store_page, FILTER_VALIDATE_BOOL );
	}

	/**
	 * @return int[]
	 */
	private static function get_store_page_ids(): array {
		$store_pages = array_combine( self::STORE_PAGES, array_map( 'wc_get_page_id', self::STORE_PAGES ) );

		$store_pages['terms'] = function_exists( 'wc_terms_and_conditions_page_id' )
			? wc_terms_and_conditions_page_id()
			: wc_get_page_id( 'terms' );

		return array_map( 'intval', array_values( (array) apply_filters( 'woocommerce_store_pages', $store_pages ) ) );
	}
}
