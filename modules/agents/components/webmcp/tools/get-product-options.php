<?php

namespace Elementor\Modules\Agents\Components\Webmcp\Tools;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Get_Product_Options extends Abstract_Commerce_Webmcp_Tool {

	const PRODUCT_POST_TYPE = 'product';

	const VARIABLE_TYPE_PREFIX = 'variable';

	const VARIATION_TYPE = 'variation';

	const TYPES_WITHOUT_OWN_PURCHASE = [ 'external', 'grouped' ];

	const VARIATIONS_PER_REQUEST = 100;

	const MAX_VARIATIONS = 500;

	public function get_slug(): string {
		return 'get-product-options';
	}

	public function get_label(): string {
		return __( 'Get product options', 'elementor' );
	}

	public function get_description(): string {
		return __( 'Get the options of one product before buying it. Returns the attributes with their allowed values, and every purchasable variation with its id, price, stock status and attribute values. Prices are in major currency units, for example 19.99. A null value means any value of that attribute is accepted, but one must still be chosen. An empty variations list means the product cannot be bought directly. When truncated is true the variations list is incomplete, so check the product url. Options added by other plugins are not included, so check the product url.', 'elementor' );
	}

	public function get_admin_description(): string {
		return __( "See a product's variations, such as size and color, with their price and stock.", 'elementor' );
	}

	public function get_input_schema(): array {
		return [
			'type' => 'object',
			'properties' => [
				'id' => [
					'type' => 'integer',
					'description' => __( 'The product id returned by search_products.', 'elementor' ),
					'minimum' => 1,
				],
			],
			'required' => [ 'id' ],
		];
	}

	public function execute( $input = null ) {
		if ( ! $this->is_relevant() ) {
			return new \WP_Error( self::ERROR_UNAVAILABLE, __( 'This site has no store.', 'elementor' ) );
		}

		$id = (int) ( ( (array) $input )['id'] ?? 0 );

		if ( ! $this->is_public_product( $id ) ) {
			return new \WP_Error( self::ERROR_NOT_FOUND, __( 'Product not found.', 'elementor' ) );
		}

		$response = rest_do_request( new \WP_REST_Request( 'GET', self::STORE_API_ROUTE . '/' . $id ) );

		if ( $response->is_error() ) {
			return $this->to_error( $response->as_error() );
		}

		return $this->to_output( (array) $response->get_data() );
	}

	private function is_public_product( int $id ): bool {
		$post = $id > 0 ? get_post( $id ) : null;

		return $post instanceof \WP_Post
			&& self::PRODUCT_POST_TYPE === $post->post_type
			&& 'publish' === $post->post_status
			&& '' === $post->post_password;
	}

	private function to_output( array $product ) {
		$type        = (string) ( $product['type'] ?? '' );
		$is_variable = 0 === strpos( $type, self::VARIABLE_TYPE_PREFIX );
		$attributes  = $this->to_objects_as_arrays( $product['attributes'] ?? [] );
		$candidates  = $is_variable ? $this->to_objects_as_arrays( $product['variations'] ?? [] ) : [];

		$variations = $is_variable
			? $this->get_variations( $product, array_slice( $candidates, 0, self::MAX_VARIATIONS ), $attributes )
			: $this->get_single_option( $product, $type );

		if ( is_wp_error( $variations ) ) {
			return $variations;
		}

		return [
			'id' => (int) ( $product['id'] ?? 0 ),
			'name' => $this->clean_text( (string) ( $product['name'] ?? '' ) ),
			'type' => $type,
			'url' => (string) ( $product['permalink'] ?? '' ),
			'currency' => (string) ( ( (array) ( $product['prices'] ?? [] ) )['currency_code'] ?? '' ),
			'attributes' => array_map( fn( array $attribute ) => $this->to_attribute( $attribute, $is_variable ), $attributes ),
			'variations' => $variations,
			'truncated' => count( $candidates ) > self::MAX_VARIATIONS,
		];
	}

	private function to_objects_as_arrays( $items ): array {
		return array_values( array_map( fn( $item ) => (array) $item, (array) $items ) );
	}

	private function to_attribute( array $attribute, bool $is_variable ): array {
		return [
			'attribute' => $this->get_attribute_key( $attribute ),
			'name' => $this->clean_text( (string) ( $attribute['name'] ?? '' ) ),
			'required' => $is_variable && ! empty( $attribute['has_variations'] ),
			'options' => array_map(
				fn( array $term ) => [
					'value' => $this->clean_text( (string) ( $term['slug'] ?? '' ) ),
					'label' => $this->clean_text( (string) ( $term['name'] ?? '' ) ),
				],
				$this->to_objects_as_arrays( $attribute['terms'] ?? [] )
			),
		];
	}

	private function get_attribute_key( array $attribute ): string {
		return $this->clean_text( (string) ( $attribute['taxonomy'] ?? $attribute['name'] ?? '' ) );
	}

	private function get_single_option( array $product, string $type ): array {
		if ( in_array( $type, self::TYPES_WITHOUT_OWN_PURCHASE, true ) || empty( $product['is_purchasable'] ) ) {
			return [];
		}

		return [ $this->to_variation( $product, [] ) ];
	}

	private function get_variations( array $product, array $candidates, array $attributes ) {
		$items = $this->fetch_variations( (int) ( $product['id'] ?? 0 ), array_column( $candidates, 'id' ) );

		if ( is_wp_error( $items ) ) {
			return $items;
		}

		$variation_attributes = array_values( array_filter( $attributes, fn( array $attribute ) => ! empty( $attribute['has_variations'] ) ) );
		$keys                 = array_map( [ $this, 'get_attribute_key' ], $variation_attributes );
		$variations           = [];

		foreach ( $candidates as $candidate ) {
			$item = $items[ (int) $candidate['id'] ] ?? [];

			if ( ! empty( $item['is_purchasable'] ) ) {
				$variations[] = $this->to_variation( $item, $this->to_variation_attributes( $candidate, $keys ) );
			}
		}

		return $variations;
	}

	private function fetch_variations( int $parent_id, array $ids ) {
		$items = [];

		foreach ( array_chunk( $ids, self::VARIATIONS_PER_REQUEST ) as $chunk ) {
			$request = new \WP_REST_Request( 'GET', self::STORE_API_ROUTE );
			$request->set_query_params( [
				'type' => self::VARIATION_TYPE,
				'parent' => [ $parent_id ],
				'include' => $chunk,
				'per_page' => self::VARIATIONS_PER_REQUEST,
			] );

			$response = rest_do_request( $request );

			if ( $response->is_error() ) {
				return $this->to_error( $response->as_error() );
			}

			foreach ( $this->to_objects_as_arrays( $response->get_data() ) as $item ) {
				$items[ (int) $item['id'] ] = $item;
			}
		}

		return $items;
	}

	private function to_variation_attributes( array $candidate, array $keys ): array {
		$attributes = [];

		foreach ( $this->to_objects_as_arrays( $candidate['attributes'] ?? [] ) as $position => $attribute ) {
			$attributes[] = [
				'attribute' => $keys[ $position ] ?? $this->clean_text( (string) $attribute['name'] ),
				'value' => isset( $attribute['value'] ) ? $this->clean_text( (string) $attribute['value'] ) : null,
			];
		}

		return $attributes;
	}

	private function to_variation( array $item, array $attributes ): array {
		$prices = (array) ( $item['prices'] ?? [] );

		return [
			'id' => (int) ( $item['id'] ?? 0 ),
			'price' => $this->to_major_units( $prices['price'] ?? '', (int) ( $prices['currency_minor_unit'] ?? $this->get_price_decimals() ) ),
			'stock_status' => $this->get_stock_status( $item ),
			'attributes' => $attributes,
		];
	}
}
