<?php

namespace Elementor\Modules\Agents\Components\Webmcp\Tools;

use Elementor\Modules\Agents\Classes\Commerce_Signal;
use Elementor\Modules\Agents\Components\Webmcp\Webmcp_Run_Route;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Search_Products extends Abstract_Webmcp_Tool {

	const MAX_QUERY_LENGTH = 200;

	const DEFAULT_LIMIT = 10;

	const MAX_LIMIT = 20;

	const STORE_API_ROUTE = '/wc/store/v1/products';

	const CATALOG_VISIBILITY_SEARCH = 'search';

	const STOCK_STATUS_IN_STOCK = 'instock';

	const STOCK_STATUS_ON_BACKORDER = 'onbackorder';

	const STOCK_STATUS_OUT_OF_STOCK = 'outofstock';

	const HEADER_TOTAL = 'X-WP-Total';

	const HEADER_TOTAL_PAGES = 'X-WP-TotalPages';

	const DECIMAL_BASE = 10;

	const DEFAULT_PRICE_DECIMALS = 2;

	const MAX_PAGE = 100;

	const MAX_CATEGORY_LENGTH = 200;

	const MAX_PRICE = 1000000000;

	const MAX_SHORT_DESCRIPTION_LENGTH = 300;

	const TAG_LIKE_PATTERN = '/<[a-z\/!?]/i';

	private Commerce_Signal $commerce_signal;

	private Prompt_Injection_Sanitizer $sanitizer;

	public function __construct( Commerce_Signal $commerce_signal, Prompt_Injection_Sanitizer $sanitizer ) {
		$this->commerce_signal = $commerce_signal;
		$this->sanitizer       = $sanitizer;
	}

	public function get_slug(): string {
		return 'search-products';
	}

	public function get_label(): string {
		return __( 'Search products', 'elementor' );
	}

	public function get_description(): string {
		return __( 'Search the products of this store. The text search matches product titles and SKUs only, not descriptions. Returns structured results with id, name, short description, price, currency, stock status, url and image, plus pagination totals. Prices are in major currency units, for example 19.99.', 'elementor' );
	}

	public function get_admin_description(): string {
		return __( 'Let agents find relevant products in your store easily.', 'elementor' );
	}

	public function get_annotations(): array {
		return [
			'readOnlyHint' => true,
			'untrustedContentHint' => true,
		];
	}

	public function get_input_schema(): array {
		return [
			'type' => 'object',
			'properties' => [
				'query' => [
					'type' => 'string',
					'description' => __( 'Words to look for in product titles and SKUs.', 'elementor' ),
					'minLength' => 1,
					'maxLength' => self::MAX_QUERY_LENGTH,
				],
				'category' => [
					'type' => [ 'string', 'integer' ],
					'description' => __( 'Optional product category slug or ID to limit the search to.', 'elementor' ),
					'maxLength' => self::MAX_CATEGORY_LENGTH,
				],
				'min_price' => [
					'type' => 'number',
					'description' => __( 'Optional minimum price in major currency units, for example 19.99.', 'elementor' ),
					'minimum' => 0,
					'maximum' => self::MAX_PRICE,
				],
				'max_price' => [
					'type' => 'number',
					'description' => __( 'Optional maximum price in major currency units, for example 99.', 'elementor' ),
					'minimum' => 0,
					'maximum' => self::MAX_PRICE,
				],
				'in_stock' => [
					'type' => 'boolean',
					'description' => __( 'Set to true to return only products that can be bought now, including backorders.', 'elementor' ),
				],
				'page' => [
					'type' => 'integer',
					'description' => __( 'Results page, starting from 1.', 'elementor' ),
					'minimum' => 1,
					'maximum' => self::MAX_PAGE,
					'default' => 1,
				],
				'limit' => [
					'type' => 'integer',
					'description' => __( 'Maximum number of results per page.', 'elementor' ),
					'minimum' => 1,
					'maximum' => self::MAX_LIMIT,
					'default' => self::DEFAULT_LIMIT,
				],
			],
			'required' => [ 'query' ],
		];
	}

	public function is_relevant(): bool {
		return $this->commerce_signal->is_store() && ! $this->commerce_signal->is_coming_soon();
	}

	public function is_listed_for_admin(): bool {
		return $this->commerce_signal->is_store();
	}

	public function execute( $input = null ) {
		if ( ! $this->is_relevant() ) {
			return new \WP_Error( self::ERROR_UNAVAILABLE, __( 'This site has no store to search.', 'elementor' ) );
		}

		$input = (array) $input;

		if ( $this->has_zero_max_price( $input ) ) {
			return new \WP_Error( self::ERROR_INVALID_INPUT, __( 'max_price is too low to match any product. Use a higher value or omit it.', 'elementor' ) );
		}

		$query = sanitize_text_field( (string) ( $input['query'] ?? '' ) );
		$page  = min( self::MAX_PAGE, max( 1, (int) ( $input['page'] ?? 1 ) ) );

		if ( '' === $query ) {
			return $this->to_output( [], $page, 0, 0 );
		}

		$response = rest_do_request( $this->build_request( $query, $input, $page ) );

		if ( $response->is_error() ) {
			return $this->to_error( $response->as_error() );
		}

		$headers = $response->get_headers();

		return $this->to_output(
			array_map( [ $this, 'to_result' ], (array) $response->get_data() ),
			$page,
			(int) ( $headers[ self::HEADER_TOTAL ] ?? 0 ),
			(int) ( $headers[ self::HEADER_TOTAL_PAGES ] ?? 0 )
		);
	}

	protected function get_price_decimals(): int {
		return function_exists( 'wc_get_price_decimals' ) ? (int) wc_get_price_decimals() : self::DEFAULT_PRICE_DECIMALS;
	}

	private function has_zero_max_price( array $input ): bool {
		return isset( $input['max_price'] )
			&& is_numeric( $input['max_price'] )
			&& 0 === $this->to_minor_units( (float) $input['max_price'] );
	}

	private function build_request( string $query, array $input, int $page ): \WP_REST_Request {
		$params = [
			'search' => $query,
			'catalog_visibility' => self::CATALOG_VISIBILITY_SEARCH,
			'page' => $page,
			'per_page' => min( self::MAX_LIMIT, max( 1, (int) ( $input['limit'] ?? self::DEFAULT_LIMIT ) ) ),
		];

		$category = sanitize_text_field( (string) ( $input['category'] ?? '' ) );

		if ( '' !== $category ) {
			$params['category'] = $category;
		}

		foreach ( [ 'min_price', 'max_price' ] as $price_param ) {
			if ( isset( $input[ $price_param ] ) && is_numeric( $input[ $price_param ] ) ) {
				$params[ $price_param ] = (string) $this->to_minor_units( (float) $input[ $price_param ] );
			}
		}

		if ( rest_sanitize_boolean( $input['in_stock'] ?? false ) ) {
			$params['stock_status'] = [ self::STOCK_STATUS_IN_STOCK, self::STOCK_STATUS_ON_BACKORDER ];
		}

		$request = new \WP_REST_Request( 'GET', self::STORE_API_ROUTE );
		$request->set_query_params( $params );

		return $request;
	}

	private function to_minor_units( float $amount ): int {
		return (int) round( $amount * ( self::DECIMAL_BASE ** $this->get_price_decimals() ) );
	}

	private function to_major_units( $minor_amount, int $decimals ): string {
		if ( '' === (string) $minor_amount ) {
			return '';
		}

		return number_format( (float) $minor_amount / ( self::DECIMAL_BASE ** $decimals ), $decimals, '.', '' );
	}

	private function to_result( $item ): array {
		$item     = (array) $item;
		$prices   = (array) ( $item['prices'] ?? [] );
		$decimals = (int) ( $prices['currency_minor_unit'] ?? $this->get_price_decimals() );

		$result = [
			'id' => (int) ( $item['id'] ?? 0 ),
			'name' => $this->clean_text( (string) ( $item['name'] ?? '' ) ),
			'short_description' => $this->get_short_description( $item ),
			'price' => $this->to_major_units( $prices['price'] ?? '', $decimals ),
			'currency' => (string) ( $prices['currency_code'] ?? '' ),
			'stock_status' => $this->get_stock_status( $item ),
			'url' => (string) ( $item['permalink'] ?? '' ),
			'image_url' => $this->get_image_url( $item ),
		];

		$price_range = (array) ( $prices['price_range'] ?? [] );

		if ( ! empty( $price_range ) ) {
			$result['price_range'] = [
				'min' => $this->to_major_units( $price_range['min_amount'] ?? '', $decimals ),
				'max' => $this->to_major_units( $price_range['max_amount'] ?? '', $decimals ),
			];
		}

		return $result;
	}

	private function get_short_description( array $item ): string {
		if ( $this->is_password_protected( $item ) ) {
			return '';
		}

		return mb_substr( $this->clean_text( (string) ( $item['short_description'] ?? '' ) ), 0, self::MAX_SHORT_DESCRIPTION_LENGTH );
	}

	private function is_password_protected( array $item ): bool {
		foreach ( [ (int) ( $item['id'] ?? 0 ), (int) ( $item['parent'] ?? 0 ) ] as $post_id ) {
			if ( $post_id > 0 && '' !== (string) get_post_field( 'post_password', $post_id, 'raw' ) ) {
				return true;
			}
		}

		return false;
	}

	private function get_stock_status( array $item ): string {
		if ( ! empty( $item['is_on_backorder'] ) ) {
			return self::STOCK_STATUS_ON_BACKORDER;
		}

		return empty( $item['is_in_stock'] ) ? self::STOCK_STATUS_OUT_OF_STOCK : self::STOCK_STATUS_IN_STOCK;
	}

	private function get_image_url( array $item ): string {
		$images = (array) ( $item['images'] ?? [] );
		$first  = (array) ( $images[0] ?? [] );

		return (string) ( $first['src'] ?? '' );
	}

	private function clean_text( string $text ): string {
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

	/**
	 * The sanitizer strips tags, which would cut plain text such as "<5W" after entities are decoded.
	 * Decoded text is only sanitized again when entity decoding produced markup or an injection pattern.
	 */
	private function needs_second_pass( string $decoded ): bool {
		return 1 === preg_match( self::TAG_LIKE_PATTERN, $decoded )
			|| $this->sanitizer->contains_injection( $decoded, Prompt_Injection_Sanitizer::CONTEXT_WEBMCP );
	}

	private function to_output( array $results, int $page, int $total, int $total_pages ): array {
		return [
			'results' => $results,
			'page' => $page,
			'total' => $total,
			'total_pages' => $total_pages,
		];
	}

	private function to_error( \WP_Error $error ): \WP_Error {
		$data   = $error->get_error_data();
		$status = (int) ( is_array( $data ) ? ( $data['status'] ?? 0 ) : 0 );

		if ( Webmcp_Run_Route::STATUS_BAD_REQUEST === $status ) {
			return new \WP_Error( self::ERROR_INVALID_INPUT, $error->get_error_message() );
		}

		return new \WP_Error( self::ERROR_UNAVAILABLE, __( 'Product search is currently unavailable.', 'elementor' ) );
	}
}
