<?php

namespace {
	if ( ! function_exists( 'wc_get_page_id' ) ) {
		// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals
		function wc_get_page_id( $page ) {
			global $mock_wc_shop_page_id;
			if ( 'shop' === $page && ! empty( $mock_wc_shop_page_id ) ) {
				return $mock_wc_shop_page_id;
			}
			$page_id = (int) get_option( "woocommerce_{$page}_page_id" );
			return $page_id ? $page_id : -1;
		}
	}

	if ( ! function_exists( 'wc_terms_and_conditions_page_id' ) ) {
		// phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals
		function wc_terms_and_conditions_page_id() {
			return max( 0, wc_get_page_id( 'terms' ) );
		}
	}
}
