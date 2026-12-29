<?php

namespace Elementor\Modules\WpRest\Classes;

<<<<<<< HEAD
use Elementor\Core\Base\Document;
=======
use Elementor\Core\Utils\Link_Attributes_Filter;
>>>>>>> fb3c93a77f (Internal: Consolidated fixes for release/stable [ED-27249] (#39049))
use Elementor\Modules\AtomicWidgets\PropTypes\Attributes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs as Interactions_Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Parser as Interactions_Parser;
use Elementor\Modules\Interactions\Validated_Save as Interactions_Validated_Save;
use Elementor\Modules\Interactions\Validation as Interactions_Validation;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Elementor_Post_Meta {
	const REJECTED_STATUS = 400;
	const STRIPPED_CODE_EFFECTS_HEADER = 'X-Elementor-Code-Effects-Stripped';

	private ?int $meta_object_id = null;

	private \SplObjectStorage $stripped_code_effects_by_request;

	public function __construct() {
		$this->stripped_code_effects_by_request = new \SplObjectStorage();
	}

	public function register(): void {
		$post_types = get_post_types_by_support( 'elementor' );

		add_filter( 'get_object_subtype_post', [ $this, 'capture_meta_object_id' ], PHP_INT_MAX, 2 );

		foreach ( $post_types as $post_type ) {
			$this->register_edit_mode_meta( $post_type );
			$this->register_template_type_meta( $post_type );
			$this->register_elementor_data_meta( $post_type );
			$this->register_page_settings_meta( $post_type );

<<<<<<< HEAD
			add_filter( "rest_pre_insert_{$post_type}", [ $this, 'reject_excess_interactions' ], 10, 2 );
			add_filter( "rest_prepare_{$post_type}", [ $this, 'attach_stripped_code_effects_header' ], 10, 3 );
=======
			add_filter( "rest_pre_insert_{$post_type}", [ $this, 'set_stored_link_attributes_source' ], 10, 2 );
>>>>>>> fb3c93a77f (Internal: Consolidated fixes for release/stable [ED-27249] (#39049))

			if ( Utils::has_pro() ) {
				$this->register_conditions_meta( $post_type );
			}
		}
	}

	private function register_edit_mode_meta( string $post_type ): void {
		register_meta( 'post', '_elementor_edit_mode', [
			'single' => true,
			'object_subtype' => $post_type,
			'show_in_rest' => [
				'schema' => [
					'title' => 'Elementor edit mode',
					'description' => 'Elementor edit mode, `builder` is required for Elementor editing',
					'type' => 'string',
					'enum' => [ '', 'builder' ],
					'default' => '',
					'context' => [ 'edit' ],
				],
			],
			'auth_callback' => [ $this, 'check_edit_permission' ],
		]);
	}

	private function register_template_type_meta( string $post_type ): void {
		$document_types = Plugin::$instance->documents->get_document_types();

		register_meta( 'post', '_elementor_template_type', [
			'single' => true,
			'object_subtype' => $post_type,
			'show_in_rest' => [
				'schema' => [
					'title' => 'Elementor template type',
					'description' => 'Elementor document type',
					'type' => 'string',
					'enum' => array_merge( array_keys( $document_types ), [ '' ] ),
					'default' => '',
					'context' => [ 'edit' ],
				],
			],
			'auth_callback' => [ $this, 'check_edit_permission' ],
		]);
	}

	private function register_elementor_data_meta( string $post_type ): void {
		register_meta( 'post', '_elementor_data', [
			'single' => true,
			'object_subtype' => $post_type,
			'show_in_rest' => [
				'schema' => [
					'title' => 'Elementor data',
					'description' => 'Elementor JSON as a string',
					'type' => 'string',
					'default' => '',
					'context' => [ 'edit' ],
				],
			],
			'auth_callback' => [ $this, 'check_edit_permission' ],
			'sanitize_callback' => [ $this, 'sanitize_elementor_data' ],
		]);
	}

	/**
	 * Meta sanitize callbacks don't receive the post ID. WordPress resolves the object subtype right before
	 * sanitizing a meta write, so this is the post being written, whichever request or hook writes it.
	 */
	public function capture_meta_object_id( $object_subtype, $object_id ) {
		$this->meta_object_id = (int) $object_id;

		return $object_subtype;
	}

	public function sanitize_elementor_data( $value ) {
		$post_id = $this->meta_object_id;
		$this->meta_object_id = null;

		if ( current_user_can( 'unfiltered_html' ) ) {
			return $value;
		}

		if ( ! is_string( $value ) ) {
			$value = $this->sanitize_stored_links( Utils::kses_post_deep( $value ) );

			return is_array( $value ) ? Link_Attributes_Filter::filter_elements( $value ) : $value;
		}

		$elementor_data = $this->decode_elementor_data( $value );

		if ( ! is_array( $elementor_data ) ) {
			return '';
		}

		if ( empty( $elementor_data ) ) {
			return wp_kses_post( $value );
		}

		// WHY - Interactions run first: kses turns the ">" of code like "=>" into "&gt;", so trusted code would no longer match.
		if ( ! Interactions_Validated_Save::is_validated( $value ) ) {
			$elementor_data = $this->sanitize_interactions( $elementor_data, $post_id );
		}

		$elementor_data = Utils::kses_post_deep( $elementor_data );
		$elementor_data = $this->sanitize_stored_links( $elementor_data );
		$elementor_data = $this->sanitize_custom_attributes( $elementor_data );
		$elementor_data = Link_Attributes_Filter::filter_elements( $elementor_data );

		return wp_json_encode( $elementor_data );
	}

	private function decode_elementor_data( string $value ) {
		$decoded = json_decode( $value, true );

		if ( JSON_ERROR_NONE === json_last_error() ) {
			return $decoded;
		}

		return json_decode( wp_kses_post( $value ), true );
	}

	public function set_stored_link_attributes_source( $prepared_post, $request ) {
		$post_id = isset( $request['id'] ) ? (int) $request['id'] : 0;

		Link_Attributes_Filter::set_stored_post_ids( [ $post_id ] );

		return $prepared_post;
	}

	private function sanitize_stored_links( $data ) {
		if ( ! is_array( $data ) ) {
			return $data;
		}

		if ( Link_Prop_Type::get_key() === ( $data['$$type'] ?? null ) && isset( $data['value']['destination'] ) ) {
			$data['value']['destination'] = $this->sanitize_link_destination( $data['value']['destination'] );
		}

		foreach ( $data as $key => $item ) {
			if ( is_array( $item ) ) {
				$data[ $key ] = $this->sanitize_stored_links( $item );
			}
		}

		return $data;
	}

	private function sanitize_link_destination( $destination ) {
		if ( is_string( $destination ) && ! is_numeric( $destination ) ) {
			return esc_url_raw( $destination );
		}

		if ( Url_Prop_Type::get_key() === ( $destination['$$type'] ?? null ) && is_string( $destination['value'] ?? null ) ) {
			return Url_Prop_Type::make()->sanitize( $destination );
		}

		return $destination;
	}

	private function sanitize_custom_attributes( array $elements ): array {
		$attributes_key = Attributes_Prop_Type::get_key();
		$attributes_prop_type = Attributes_Prop_Type::make();

		foreach ( $elements as $index => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element['settings'][ $attributes_key ] ) ) {
				$attributes = $element['settings'][ $attributes_key ];

				if ( $attributes_prop_type->validate( $attributes ) ) {
					$elements[ $index ]['settings'][ $attributes_key ] = $attributes_prop_type->sanitize( $attributes );
				} else {
					unset( $elements[ $index ]['settings'][ $attributes_key ] );
				}
			}

			if ( isset( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$elements[ $index ]['elements'] = $this->sanitize_custom_attributes( $element['elements'] );
			}
		}

		return $elements;
	}

	public function attach_stripped_code_effects_header( $response, $post, $request ) {
		$stripped_count = $this->stripped_code_effects_by_request[ $request ] ?? 0;
		unset( $this->stripped_code_effects_by_request[ $request ] );

		if ( $stripped_count > 0 && $response instanceof \WP_HTTP_Response ) {
			$response->header( self::STRIPPED_CODE_EFFECTS_HEADER, (string) $stripped_count );
		}

		return $response;
	}

	public function reject_excess_interactions( $prepared_post, $request ) {
		if ( is_wp_error( $prepared_post ) || current_user_can( 'unfiltered_html' ) ) {
			return $prepared_post;
		}

		$post_id = isset( $prepared_post->ID ) ? (int) $prepared_post->ID : (int) $request->get_param( 'id' );

		$meta = $request->get_param( 'meta' );
		$value = is_array( $meta ) ? ( $meta['_elementor_data'] ?? null ) : null;
		$elements = is_string( $value ) ? json_decode( $value, true ) : null;

		if ( ! is_array( $elements ) ) {
			return $prepared_post;
		}

		try {
			$trusted = $this->get_trusted_code_effects( $elements, $post_id );
			$validation = new Interactions_Validation( $trusted );
			$validation->sanitize( [ 'elements' => $elements ] );
			$validation->validate();
			$this->stripped_code_effects_by_request[ $request ] = $validation->get_stripped_count();
		} catch ( \Exception $e ) {
			return new \WP_Error(
				'elementor_interactions_limit_exceeded',
				$e->getMessage(),
				[ 'status' => self::REJECTED_STATUS ]
			);
		}

		return $prepared_post;
	}

	private function sanitize_interactions( array $elements, ?int $post_id ): array {
		$element_ids_with_array_interactions = $this->collect_element_ids_with_array_interactions( $elements );

		$trusted = $this->get_trusted_code_effects( $elements, $post_id );
		$document = ( new Interactions_Validation( $trusted ) )->sanitize( [ 'elements' => $elements ] );
		$document = ( new Interactions_Parser( $post_id ?? 0 ) )->assign_interaction_ids( $document );

		$elements = $this->restore_array_interactions_where_needed(
			Interactions_Code_Effect_Code_Refs::store_in_elements( $document['elements'] ),
			$element_ids_with_array_interactions
		);

		return $this->sanitize_interactions_extension( $elements );
	}

	private function get_trusted_code_effects( array $elements, ?int $post_id ): array {
		$document = $post_id ? Plugin::$instance->documents->get( $post_id ) : null;

		return Interactions_Module::get_trusted_code_effects( [ 'elements' => $elements ], $document instanceof Document ? $document : null );
	}

	private function collect_element_ids_with_array_interactions( array $elements ): array {
		$element_ids = [];

		foreach ( $elements as $element ) {
			if ( ! empty( $element['id'] ) && isset( $element['interactions'] ) && is_array( $element['interactions'] ) ) {
				$element_ids[ $element['id'] ] = true;
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element_ids += $this->collect_element_ids_with_array_interactions( $element['elements'] );
			}
		}

		return $element_ids;
	}

	private function restore_array_interactions_where_needed( array $elements, array $element_ids_with_array_interactions ): array {
		foreach ( $elements as &$element ) {
			if (
				! empty( $element['id'] )
				&& isset( $element_ids_with_array_interactions[ $element['id'] ] )
				&& isset( $element['interactions'] )
				&& is_string( $element['interactions'] )
			) {
				$decoded = json_decode( $element['interactions'], true );

				if ( JSON_ERROR_NONE === json_last_error() && is_array( $decoded ) ) {
					$element['interactions'] = $decoded;
				}
			}

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = $this->restore_array_interactions_where_needed(
					$element['elements'],
					$element_ids_with_array_interactions
				);
			}
		}

		return $elements;
	}

	protected function sanitize_interactions_extension( array $elements ): array {
		return $elements;
	}

	private function register_page_settings_meta( string $post_type ): void {
		register_meta( 'post', '_elementor_page_settings', [
			'single' => true,
			'object_subtype' => $post_type,
			'type' => 'object',
			'show_in_rest' => [
				'schema' => [
					'title' => 'Elementor page settings',
					'description' => 'Elementor page level settings',
					'type' => 'object',
					'properties' => [
						'hide_title' => [
							'type' => 'string',
							'enum' => [ 'yes', 'no' ],
							'default' => '',
						],
					],
					'default' => '{}',
					'additionalProperties' => true,
					'context' => [ 'edit' ],
				],
			],
			'auth_callback' => [ $this, 'check_edit_permission' ],
			'sanitize_callback' => [ $this, 'sanitize_page_settings' ],
		]);
	}

	public function sanitize_page_settings( $value ) {
		if ( current_user_can( 'unfiltered_html' ) ) {
			return $value;
		}

		return Utils::kses_post_deep( $value );
	}

	private function register_conditions_meta( string $post_type ): void {
		register_meta( 'post', '_elementor_conditions', [
			'object_subtype' => $post_type,
			'type' => 'object',
			'title' => 'Elementor conditions',
			'description' => 'Elementor conditions',
			'single' => true,
			'show_in_rest' => [
				'schema' => [
					'description' => 'Elementor conditions',
					'type' => 'array',
					'additionalProperties' => true,
					'default' => [],
					'context' => [ 'edit' ],
				],
			],
			'auth_callback' => [ $this, 'check_edit_permission' ],
		]);
	}

	/**
	 * Check if current user has permission to edit the specific post with elementor
	 *
	 * @param bool   $allowed Whether the user can add the post meta. Default false.
	 * @param string $meta_key The meta key.
	 * @param int    $post_id Post ID.
	 * @return bool
	 * @since 3.27.0
	 */
	public function check_edit_permission( bool $allowed, string $meta_key, int $post_id ): bool {
		$document = Plugin::$instance->documents->get( $post_id );

		return $document && $document->is_editable_by_current_user();
	}
}
