<?php

namespace Elementor\Modules\Agents\Classes;

use Automattic\WooCommerce\Internal\LlmsTxt\LlmsTxt;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Woocommerce_Llms_Guidance {

	public function get_section(): string {
		if ( ! function_exists( 'wc_get_container' ) || ! class_exists( LlmsTxt::class ) ) {
			return '';
		}

		try {
			return (string) ( wc_get_container()->get( LlmsTxt::class )->get_status()['section'] ?? '' );
		} catch ( \Throwable $error ) {
			return '';
		}
	}
}
