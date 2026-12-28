<?php

namespace Elementor\Modules\Agents\Classes;

use Automattic\WooCommerce\Utilities\FeaturesUtil;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Commerce_Signal {

	const UCP_PATH = '/.well-known/ucp';

	const UCP_PROFILE_KEY = 'ucp';

	const UCP_PROBE_TIMEOUT = 5;

	const UCP_MAX_REDIRECTS = 3;

	const UCP_MAX_RESPONSE_BYTES = 1048576;

	const HTTP_OK = 200;

	const ADD_TO_CART_PROBE_LIMIT = 20;

	const AGENTIC_CHECKOUT_FEATURE = 'agentic_checkout';

	const UCP_FEATURE = 'ucp';

	const GUEST_CHECKOUT_OPTION = 'woocommerce_enable_guest_checkout';

	const COMING_SOON_OPTION = 'woocommerce_coming_soon';

	const PAGE_CART = 'cart';

	const PAGE_CHECKOUT = 'checkout';

	const FEED_PLUGINS = [
		'google-listings-and-ads/google-listings-and-ads.php',
		'woo-product-feed-pro/woocommerce-sea.php',
		'webappick-product-feed-for-woocommerce/woo-feed.php',
		'facebook-for-woocommerce/facebook-for-woocommerce.php',
		'pinterest-for-woocommerce/pinterest-for-woocommerce.php',
	];

	public function get(): ?array {
		if ( ! $this->is_store() ) {
			return null;
		}

		$ucp_feature = $this->is_ucp_feature_enabled();
		$ucp_profile = $this->has_ucp_profile();

		return [
			'wooActive' => $this->is_woocommerce_active(),
			'publishedProducts' => $this->count_published_products(),
			'guestCheckout' => $this->is_guest_checkout_enabled(),
			'agenticCheckout' => $this->is_agentic_checkout_enabled(),
			'ucp' => $ucp_feature || $ucp_profile,
			'feedPlugin' => $this->has_product_feed_plugin(),
			'ucpFeature' => $ucp_feature,
			'ucpProfile' => $ucp_profile,
			'checkoutReadiness' => [
				'cartPage' => $this->is_page_published( self::PAGE_CART ),
				'checkoutPage' => $this->is_page_published( self::PAGE_CHECKOUT ),
				'addToCartResolves' => $this->does_add_to_cart_resolve(),
			],
		];
	}

	public function is_store(): bool {
		return $this->is_woocommerce_active() && $this->count_published_products() > 0;
	}

	public function is_coming_soon(): bool {
		return 'yes' === get_option( self::COMING_SOON_OPTION );
	}

	protected function is_woocommerce_active(): bool {
		return class_exists( 'WooCommerce' );
	}

	protected function count_published_products(): int {
		$counts = wp_count_posts( 'product' );

		return (int) ( $counts->publish ?? 0 );
	}

	protected function is_guest_checkout_enabled(): bool {
		return 'yes' === get_option( self::GUEST_CHECKOUT_OPTION );
	}

	/**
	 * The experimental `agentic_checkout` feature only exists in WooCommerce 10.4 to 11.1; 11.2 removed it and `ucp` is the current flag.
	 */
	protected function is_agentic_checkout_enabled(): bool {
		return $this->is_woocommerce_feature_enabled( self::AGENTIC_CHECKOUT_FEATURE );
	}

	protected function is_ucp_feature_enabled(): bool {
		return $this->is_woocommerce_feature_enabled( self::UCP_FEATURE );
	}

	private function is_woocommerce_feature_enabled( string $feature ): bool {
		if ( ! class_exists( FeaturesUtil::class ) ) {
			return false;
		}

		return (bool) FeaturesUtil::feature_is_enabled( $feature );
	}

	protected function has_ucp_profile(): bool {
		$response = wp_remote_get( home_url( self::UCP_PATH ), [
			'timeout' => self::UCP_PROBE_TIMEOUT,
			'redirection' => self::UCP_MAX_REDIRECTS,
			'limit_response_size' => self::UCP_MAX_RESPONSE_BYTES,
			// Same filter WordPress uses for its own loopback requests.
			'sslverify' => apply_filters( 'https_local_ssl_verify', false ),
		] );

		if ( is_wp_error( $response ) || self::HTTP_OK !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return false;
		}

		if ( ! $this->is_site_host( wp_parse_url( $this->get_final_url( $response ), PHP_URL_HOST ) ) ) {
			return false;
		}

		$profile = json_decode( wp_remote_retrieve_body( $response ), true );

		return is_array( $profile ) && isset( $profile[ self::UCP_PROFILE_KEY ] );
	}

	private function get_final_url( array $response ): string {
		$http_response = $response['http_response'] ?? null;

		if ( ! ( $http_response instanceof \WP_HTTP_Requests_Response ) ) {
			return home_url( self::UCP_PATH );
		}

		return (string) $http_response->get_response_object()->url;
	}

	protected function has_product_feed_plugin(): bool {
		if ( ! function_exists( 'is_plugin_active' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		return ! empty( array_filter( self::FEED_PLUGINS, 'is_plugin_active' ) );
	}

	protected function is_page_published( string $page ): bool {
		$page_id = (int) wc_get_page_id( $page );

		return $page_id > 0 && 'publish' === get_post_status( $page_id );
	}

	protected function does_add_to_cart_resolve(): bool {
		$products = wc_get_products( [
			'limit' => self::ADD_TO_CART_PROBE_LIMIT,
			'status' => 'publish',
			'stock_status' => 'instock',
		] );

		foreach ( $products as $product ) {
			if ( $this->has_resolvable_add_to_cart_url( $product ) ) {
				return true;
			}
		}

		return false;
	}

	private function has_resolvable_add_to_cart_url( $product ): bool {
		if ( ! $product->is_purchasable() ) {
			return false;
		}

		$url = (string) $product->add_to_cart_url();

		return '' !== $url && $this->is_same_site_url( $url );
	}

	/**
	 * WooCommerce builds the simple product add-to-cart URL from the current request URI, so it is relative.
	 */
	private function is_same_site_url( string $url ): bool {
		$host = wp_parse_url( $url, PHP_URL_HOST );

		return empty( $host ) || $this->is_site_host( $host );
	}

	private function is_site_host( $host ): bool {
		return is_string( $host ) && strtolower( $host ) === strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
	}
}
