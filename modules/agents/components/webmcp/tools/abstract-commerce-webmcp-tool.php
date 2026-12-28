<?php

namespace Elementor\Modules\Agents\Components\Webmcp\Tools;

use Elementor\Modules\Agents\Classes\Commerce_Signal;
use Elementor\Modules\Agents\Components\Webmcp\Webmcp_Run_Route;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Abstract_Commerce_Webmcp_Tool extends Abstract_Webmcp_Tool {

	const STORE_API_ROUTE = '/wc/store/v1/products';

	const STOCK_STATUS_IN_STOCK = 'instock';

	const STOCK_STATUS_ON_BACKORDER = 'onbackorder';

	const STOCK_STATUS_OUT_OF_STOCK = 'outofstock';

	const DECIMAL_BASE = 10;

	const DEFAULT_PRICE_DECIMALS = 2;

	const TAG_LIKE_PATTERN = '/<[a-z\/!?]/i';

	private Commerce_Signal $commerce_signal;

	private Prompt_Injection_Sanitizer $sanitizer;

	public function __construct( Commerce_Signal $commerce_signal, Prompt_Injection_Sanitizer $sanitizer ) {
		$this->commerce_signal = $commerce_signal;
		$this->sanitizer       = $sanitizer;
	}

	public function get_annotations(): array {
		return [
			'readOnlyHint' => true,
			'untrustedContentHint' => true,
		];
	}

	public function is_relevant(): bool {
		return $this->commerce_signal->is_store() && ! $this->commerce_signal->is_coming_soon();
	}

	public function is_listed_for_admin(): bool {
		return $this->commerce_signal->is_store();
	}

	protected function get_price_decimals(): int {
		return function_exists( 'wc_get_price_decimals' ) ? (int) wc_get_price_decimals() : self::DEFAULT_PRICE_DECIMALS;
	}

	protected function to_major_units( $minor_amount, int $decimals ): string {
		if ( '' === (string) $minor_amount ) {
			return '';
		}

		return number_format( (float) $minor_amount / ( self::DECIMAL_BASE ** $decimals ), $decimals, '.', '' );
	}

	protected function get_stock_status( array $item ): string {
		if ( ! empty( $item['is_on_backorder'] ) ) {
			return self::STOCK_STATUS_ON_BACKORDER;
		}

		return empty( $item['is_in_stock'] ) ? self::STOCK_STATUS_OUT_OF_STOCK : self::STOCK_STATUS_IN_STOCK;
	}

	protected function clean_text( string $text ): string {
		$sanitized = $this->sanitizer->sanitize( $text, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP );
		$decoded   = html_entity_decode( $sanitized, ENT_QUOTES | ENT_HTML5, 'UTF-8' );

		if ( $this->needs_second_pass( $decoded ) ) {
			$flattened = $this->sanitizer->sanitize( $decoded, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP );

			return $this->sanitizer->contains_injection( $flattened, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP )
				? $this->sanitizer->sanitize( $flattened, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP )
				: $flattened;
		}

		return $decoded;
	}

	protected function to_error( \WP_Error $error ): \WP_Error {
		$data   = $error->get_error_data();
		$status = (int) ( is_array( $data ) ? ( $data['status'] ?? 0 ) : 0 );

		if ( Webmcp_Run_Route::STATUS_BAD_REQUEST === $status ) {
			return new \WP_Error( self::ERROR_INVALID_INPUT, $error->get_error_message() );
		}

		return new \WP_Error( self::ERROR_UNAVAILABLE, __( 'Product data is currently unavailable.', 'elementor' ) );
	}

	/**
	 * The sanitizer strips tags, which would cut plain text such as "<5W" after entities are decoded.
	 * Decoded text is only sanitized again when entity decoding produced markup or an injection pattern.
	 */
	private function needs_second_pass( string $decoded ): bool {
		return 1 === preg_match( self::TAG_LIKE_PATTERN, $decoded )
			|| $this->sanitizer->contains_injection( $decoded, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP );
	}
}
