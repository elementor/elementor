<?php

if ( ! class_exists( 'WooCommerce' ) ) {
	class WooCommerce {
		public $version = '9.0.0';
	}
}

if ( ! class_exists( 'WC_Install' ) ) {
	class WC_Install {
		public static function install() {}
	}
}

if ( ! function_exists( 'wc_get_page_id' ) ) {
	function wc_get_page_id( $page ) {
		global $mock_wc_shop_page_id;

		if ( 'shop' === $page ) {
			return $mock_wc_shop_page_id;
		}

		return -1;
	}
}
