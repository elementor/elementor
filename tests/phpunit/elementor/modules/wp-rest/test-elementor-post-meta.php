<?php

namespace Elementor\Testing\Modules\WpRest;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use Elementor\Modules\Interactions\Validated_Save as Interactions_Validated_Save;
use Elementor\Modules\Interactions\Validation as Interactions_Validation;
use Elementor\Modules\WpRest\Classes\Elementor_Post_Meta;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Elementor_Post_Meta extends Elementor_Test_Base {
	const PROBE_VALUE = '[]';

	protected Elementor_Post_Meta $post_meta;

	protected int $post_id;

	public function setUp(): void {
		parent::setUp();

		$this->post_meta = new Elementor_Post_Meta();
		$this->post_id = $this->factory()->create_and_get_default_post()->ID;

		$document = Plugin::$instance->documents->get( $this->post_id );
		$document->set_is_built_with_elementor( true );

		$this->remove_sanitizers_leaked_by_earlier_tests();

		do_action( 'rest_api_init' );
	}

	/**
	 * The WP test library restores meta hooks separately from other hooks, so sanitizers leaked by earlier
	 * tests outlive the post ID filter registered with them, and would strip the stored code effects.
	 */
	private function remove_sanitizers_leaked_by_earlier_tests(): void {
		remove_all_filters( 'sanitize_post_meta__elementor_data_for_post' );
	}

	public function test_register() {
		// Arrange
		$this->post_meta->register();

		// Act
		$request = new \WP_REST_Request( 'OPTIONS', '/wp/v2/posts' );
		$response = rest_get_server()->dispatch( $request );
		$data = $response->get_data();
		$meta_schema = $data['schema']['properties']['meta']['properties'];

		// Assert
		$this->assertArrayHasKey( '_elementor_edit_mode', $meta_schema );
		$this->assertArrayHasKey( '_elementor_template_type', $meta_schema );
		$this->assertArrayHasKey( '_elementor_data', $meta_schema );
		$this->assertArrayHasKey( '_elementor_page_settings', $meta_schema );
	}

	public function test_check_edit_permission_with_valid_user() {
		// Arrange
		$this->act_as_admin();

		// Act
		$has_permission = $this->post_meta->check_edit_permission( true, '_elementor_edit_mode', $this->post_id );

		// Assert
		$this->assertTrue( $has_permission );
	}

	public function test_check_edit_permission_with_invalid_user() {
		// Arrange
		$this->act_as_subscriber();

		// Act
		$has_permission = $this->post_meta->check_edit_permission( true, '_elementor_edit_mode', $this->post_id );

		// Assert
		$this->assertFalse( $has_permission );
	}

	public function test_check_edit_permission_with_non_elementor_post() {
		// Arrange
		$this->act_as_admin();
		$non_elementor_post_id = $this->factory()->post->create();

		// Act
		$has_permission = $this->post_meta->check_edit_permission( true, '_elementor_edit_mode', $non_elementor_post_id );

		// Assert
		$this->assertTrue( $has_permission );
	}

	public function test_check_edit_permission_with_elementor_post_and_excluded_user_roles() {
		// Arrange
		$this->act_as_admin();
		update_option( 'elementor_exclude_user_roles', [ 'administrator' ] );

		// Act
		$has_permission = $this->post_meta->check_edit_permission( true, '_elementor_edit_mode', $this->post_id );

		// Assert
		$this->assertFalse( $has_permission );
	}

	public function test_meta_should_not_be_registered_for_non_elementor_post_types() {
		// Arrange
		$this->act_as_admin();

		register_post_type( 'non_elementor', [
			'public' => true,
			'show_in_rest' => true,
			'supports' => [ 'title', 'editor', 'custom-fields' ],
		] );

		do_action( 'rest_api_init' );

		// Act
		$request = new \WP_REST_Request( 'OPTIONS', '/wp/v2/non_elementor' );
		$response = rest_get_server()->dispatch( $request );
		$data = $response->get_data();

		// Assert
		$meta_schema = $data['schema']['properties']['meta']['properties'];
		$this->assertArrayNotHasKey( '_elementor_edit_mode', $meta_schema );
		$this->assertArrayNotHasKey( '_elementor_template_type', $meta_schema );
		$this->assertArrayNotHasKey( '_elementor_data', $meta_schema );
		$this->assertArrayNotHasKey( '_elementor_page_settings', $meta_schema );
	}

	public function test_page_settings_json_object_should_be_saved_as_an_array() {
		// Arrange
		$this->act_as_admin();

		$page_settings = [
			'hide_title' => 'yes',
			'custom_setting' => 'value',
		];

		$object_settings = (object) [
			'meta' => (object) [
				'_elementor_page_settings' => (object) $page_settings,
			],
		];

		$json_string = wp_json_encode( $object_settings );

		// Act
		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_body( $json_string );
		$request->set_header( 'content-type', 'application/json' );
		rest_get_server()->dispatch( $request );

		// Assert
		$saved_value = get_post_meta( $this->post_id, '_elementor_page_settings', true );
		$this->assertEquals( $page_settings, $saved_value, 'Saved value should be an array' );
	}

	public function test_sanitize_elementor_data__cleans_attributes_for_users_without_unfiltered_html() {
		// Arrange.
		$this->act_as( 'contributor' );
		$elementor_data = $this->make_elementor_data_with_attributes( $this->make_attributes( [
			'role' => 'button',
			'href' => 'custom-scheme:page',
			'onclick' => 'a',
			'x-init' => 'a',
		] ) );

		// Act.
		$sanitized = json_decode( $this->post_meta->sanitize_elementor_data( $elementor_data ), true );

		// Assert.
		$expected = [
			'role' => 'button',
			'href' => 'page',
		];
		$this->assertSame( $expected, $this->get_attribute_pairs( $sanitized[0]['settings']['attributes'] ) );
		$this->assertSame( $expected, $this->get_attribute_pairs( $sanitized[0]['elements'][0]['settings']['attributes'] ) );
		$this->assertSame( 'a', $sanitized[0]['settings']['tag']['value'] );
	}

	public function test_sanitize_elementor_data__removes_malformed_attributes_for_users_without_unfiltered_html() {
		// Arrange.
		$this->act_as( 'contributor' );
		$elementor_data = $this->make_elementor_data_with_attributes( [
			'$$type' => 'attributes',
			'value' => 'role="button"',
		] );

		// Act.
		$sanitized = json_decode( $this->post_meta->sanitize_elementor_data( $elementor_data ), true );

		// Assert.
		$this->assertArrayNotHasKey( 'attributes', $sanitized[0]['settings'] );
		$this->assertArrayNotHasKey( 'attributes', $sanitized[0]['elements'][0]['settings'] );
	}

	public function test_sanitize_elementor_data__keeps_attributes_for_users_with_unfiltered_html() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$elementor_data = $this->make_elementor_data_with_attributes();

		// Act.
		$sanitized = $this->post_meta->sanitize_elementor_data( $elementor_data );

		// Assert.
		$this->assertSame( $elementor_data, $sanitized );
	}

	/**
	 * @dataProvider code_interactions_experiment_states
	 */
	public function test_sanitize_elementor_data__keeps_valid_and_drops_invalid_interactions_for_users_without_unfiltered_html( string $state ) {
		// Arrange.
		$this->set_code_interactions_state( $state );
		$this->act_as( 'contributor' );
		$valid_item = $this->make_interaction_item( 'a\\b' );
		$elementor_data = $this->make_elementor_data_with_interactions( [ $valid_item, [ '$$type' => 'unknown', 'value' => [] ] ] );

		// Act.
		$sanitized = json_decode( $this->post_meta->sanitize_elementor_data( $elementor_data ), true );

		// Assert.
		$items = json_decode( $sanitized[0]['interactions'], true )['items'];
		$this->assertCount( 1, $items );
		$this->assertSame( 'a\\b', $items[0]['value']['animation']['value']['config']['value']['easing']['value'] );
		$this->assertSame( 'load', $items[0]['value']['trigger']['value'] );
	}

	public function test_sanitize_elementor_data__keeps_array_shaped_interactions_as_array_for_users_without_unfiltered_html() {
		// Arrange.
		$this->act_as( 'contributor' );
		$elementor_data = $this->make_elementor_data_with_interactions( [ $this->make_interaction_item( 'linear' ) ], true );

		// Act.
		$sanitized = json_decode( $this->post_meta->sanitize_elementor_data( $elementor_data ), true );

		// Assert.
		$this->assertIsArray( $sanitized[0]['interactions'] );
		$this->assertCount( 1, $sanitized[0]['interactions']['items'] );
	}

	/**
	 * @dataProvider code_interactions_experiment_states
	 */
	public function test_sanitize_elementor_data__keeps_interactions_untouched_for_users_with_unfiltered_html( string $state ) {
		// Arrange.
		$this->set_code_interactions_state( $state );
		$this->act_as_admin_or_network_admin();
		$elementor_data = $this->make_elementor_data_with_interactions( [ [ '$$type' => 'unknown', 'value' => [] ] ] );

		// Act.
		$sanitized = $this->post_meta->sanitize_elementor_data( $elementor_data );

		// Assert.
		$this->assertSame( $elementor_data, $sanitized );
	}

	public function test_rest_update__rejects_excess_interactions_and_preserves_stored_meta() {
		// Arrange.
		$this->act_as( 'editor' );
		$this->revoke_unfiltered_html();
		update_post_meta( $this->post_id, '_elementor_data', wp_slash( $this->make_elementor_data_with_interactions( [ $this->make_interaction_item( 'linear' ) ] ) ) );
		$stored = get_post_meta( $this->post_id, '_elementor_data', true );
		$excess = array_fill( 0, $this->get_interactions_limit() + 1, $this->make_interaction_item( 'linear' ) );
		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_param( 'meta', [ '_elementor_data' => $this->make_elementor_data_with_interactions( $excess ) ] );

		// Act.
		$response = rest_get_server()->dispatch( $request );

		// Assert.
		$this->assertSame( Elementor_Post_Meta::REJECTED_STATUS, $response->get_status() );
		$this->assertSame( 'elementor_interactions_limit_exceeded', $response->get_data()['code'] );
		$this->assertSame( $stored, get_post_meta( $this->post_id, '_elementor_data', true ) );
	}

	public function test_rest_update__accepts_interactions_at_the_limit() {
		// Arrange.
		$this->act_as( 'editor' );
		$items = array_fill( 0, $this->get_interactions_limit(), $this->make_interaction_item( 'linear' ) );
		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_param( 'meta', [ '_elementor_data' => $this->make_elementor_data_with_interactions( $items ) ] );

		// Act.
		$response = rest_get_server()->dispatch( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
	}

	private function revoke_unfiltered_html(): void {
		add_filter( 'map_meta_cap', fn ( $caps, $cap ) => 'unfiltered_html' === $cap ? [ 'do_not_allow' ] : $caps, 10, 2 );
	}

	private function get_interactions_limit(): int {
		return Interactions_Validation::MAX_NUMBER_OF_INTERACTIONS;
	}

	public function code_interactions_experiment_states(): array {
		return [
			'experiment on' => [ Experiments_Manager::STATE_ACTIVE ],
			'experiment off' => [ Experiments_Manager::STATE_INACTIVE ],
		];
	}

	private function set_code_interactions_state( string $state ): void {
		Plugin::$instance->experiments->add_feature( Interactions_Module::get_code_interactions_experiment_data() );
		Plugin::$instance->experiments->set_feature_default_state( Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME, $state );
	}

	private function make_interaction_item( string $easing ): array {
		$string_prop = fn ( $value ) => [ '$$type' => 'string', 'value' => $value ];

		return [
			'$$type' => 'interaction-item',
			'value' => [
				'trigger' => $string_prop( 'load' ),
				'animation' => [
					'$$type' => 'animation-preset-props',
					'value' => [
						'effect' => $string_prop( 'fade' ),
						'type' => $string_prop( 'in' ),
						'direction' => $string_prop( '' ),
						'timing_config' => [
							'$$type' => 'timing-config',
							'value' => [
								'duration' => [ '$$type' => 'number', 'value' => 300 ],
								'delay' => [ '$$type' => 'number', 'value' => 0 ],
							],
						],
						'config' => [
							'$$type' => 'animation-config',
							'value' => [ 'easing' => $string_prop( $easing ) ],
						],
					],
				],
			],
		];
	}

	private function make_elementor_data_with_interactions( array $items, bool $as_array = false ): string {
		$interactions = [ 'items' => $items, 'version' => 1 ];

		return wp_json_encode( [
			[
				'id' => 'abc1234',
				'elType' => 'e-div-block',
				'settings' => [],
				'interactions' => $as_array ? $interactions : wp_json_encode( $interactions ),
				'elements' => [],
			],
		] );
	}

	private function make_attributes( array $pairs ): array {
		$items = [];

		foreach ( $pairs as $key => $value ) {
			$items[] = [
				'$$type' => 'key-value',
				'value' => [
					'key' => [ '$$type' => 'string', 'value' => $key ],
					'value' => [ '$$type' => 'string', 'value' => $value ],
				],
			];
		}

		return [
			'$$type' => 'attributes',
			'value' => $items,
		];
	}

	private function get_attribute_pairs( array $attributes ): array {
		$pairs = [];

		foreach ( $attributes['value'] as $item ) {
			$pairs[ $item['value']['key']['value'] ] = $item['value']['value']['value'];
		}

		return $pairs;
	}

	private function make_elementor_data_with_attributes( ?array $attributes = null ): string {
		$attributes = $attributes ?? $this->make_attributes( [ 'href' => 'https://example.com' ] );

		return wp_json_encode( [
			[
				'id' => 'parent1',
				'elType' => 'e-div-block',
				'settings' => [
					'tag' => [ '$$type' => 'string', 'value' => 'a' ],
					'attributes' => $attributes,
				],
				'elements' => [
					[
						'id' => 'child01',
						'elType' => 'widget',
						'widgetType' => 'e-paragraph',
						'settings' => [ 'attributes' => $attributes ],
						'elements' => [],
					],
				],
			],
		] );
	}

	/**
	 * @see https://github.com/elementor/elementor/issues/30160
	 * Issue caused by WP_REST_Meta_Fields::is_meta_value_same_as_stored_value() function that attempted to
	 * sanitize the meta value as a string by using a default type of 'string' in the schema.
	 */
	public function test_page_settings_should_be_saved_when_meta_value_is_same_as_stored_value() {
		// Arrange
		$this->act_as_admin();

		$page_settings = [
			'hide_title' => 'yes',
			'custom_setting' => 'value',
		];

		update_post_meta( $this->post_id, '_elementor_page_settings', $page_settings );

		// Act
		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_param( 'meta', [
			'_elementor_page_settings' => $page_settings,
		] );
		$request->set_header( 'content-type', 'application/json' );
		$data = rest_get_server()->dispatch( $request );

		// Assert
		$this->assertEquals( 200, $data->get_status(), 'Status should be 200' );
	}

	public function test_sanitize_elementor_data__keeps_allowed_link_destinations_for_contributor() {
		// Arrange.
		$this->act_as( 'contributor' );
		$destinations = [
			$this->url_destination( 'https://example.com/welcome' ),
			$this->url_destination( 'mailto:user@example.com' ),
			$this->url_destination( '/welcome' ),
			$this->url_destination( '#welcome' ),
			[
				'$$type' => 'query',
				'value' => [
					'id' => [
						'$$type' => 'number',
						'value' => 15,
					],
				],
			],
		];

		// Act.
		$stored = json_decode( $this->post_meta->sanitize_elementor_data( $this->elementor_data_with_destinations( $destinations ) ), true );

		// Assert.
		$this->assertSame( $destinations, $this->destinations_from( $stored ) );
	}

	public function test_sanitize_elementor_data__clears_disallowed_link_protocol_for_contributor() {
		// Arrange.
		$this->act_as( 'contributor' );
		$stored_input = $this->elementor_data_with_destinations( [
			$this->url_destination( 'notascheme:value' ),
			'notascheme:value',
		] );

		// Act.
		$stored = json_decode( $this->post_meta->sanitize_elementor_data( $stored_input ), true );

		// Assert.
		$destinations = $this->destinations_from( $stored );
		$this->assertSame( $this->url_destination( '' ), $destinations[0] );
		$this->assertSame( '', $destinations[1] );
	}

	public function test_rest_update__keeps_link_destination_added_by_admin() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$elementor_data = $this->elementor_data_with_destinations( [
			'notascheme:value',
		] );
		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_param( 'meta', [
			'_elementor_edit_mode' => 'builder',
			'_elementor_data' => $elementor_data,
		] );

		// Act.
		$response = rest_get_server()->dispatch( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$saved = json_decode( get_post_meta( $this->post_id, '_elementor_data', true ), true );
		$this->assertSame( [ 'notascheme:value' ], $this->destinations_from( $saved ) );
	}

	public function test_sanitize_elementor_data__keeps_link_destination_for_unfiltered_user() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_input = $this->elementor_data_with_destinations( [ 'notascheme:value' ] );

		// Act.
		$stored = $this->post_meta->sanitize_elementor_data( $stored_input );

		// Assert.
		$this->assertSame( $stored_input, $stored );
	}

	public function test_rest_meta_write__keeps_stored_and_trusted_code_effects_and_drops_new_for_editor() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$trusted_item = $this->create_code_effect_item( 'trusted-1', 'element.style.color = "red";' );
		$untrusted_item = $this->create_code_effect_item( 'new-1', 'alert("xss");' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$this->act_as_admin();
		$this->revoke_unfiltered_html();

		$trust_filter = function ( $trusted ) use ( $trusted_item ) {
			$trusted['trusted-1'] = $trusted_item;
			return $trusted;
		};
		add_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );

		try {
			$payload = wp_json_encode( [
				$this->element_with_interactions( 'el-1', [ $stored_item, $trusted_item, $untrusted_item ] ),
			] );

			$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
			$request->set_param( 'meta', [ '_elementor_data' => $payload ] );

			// Act.
			$response = rest_get_server()->dispatch( $request );

			// Assert.
			$this->assertSame( 200, $response->get_status() );
			$saved = json_decode( get_post_meta( $this->post_id, '_elementor_data', true ), true );
			$interactions = json_decode( $saved[0]['interactions'], true );
			$ids = array_map( fn( $item ) => $item['value']['interaction_id']['value'], $interactions['items'] );
			$this->assertSame( [ 'stored-1', 'trusted-1' ], $ids );
		} finally {
			remove_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );
		}
	}

	public function test_rest_meta_write__sets_stripped_header_only_when_dropped_without_unfiltered_html() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$untrusted_item = $this->create_code_effect_item( 'new-1', 'alert("xss");' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);
		Plugin::$instance->documents->get( $this->post_id, false );

		$this->act_as_editor();
		$deny_unfiltered_html = function ( $allcaps ) {
			$allcaps['unfiltered_html'] = false;
			return $allcaps;
		};
		add_filter( 'user_has_cap', $deny_unfiltered_html );

		$drop_request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$drop_request->set_param( 'meta', [
			'_elementor_data' => wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item, $untrusted_item ] ) ] ),
		] );

		$clean_request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$clean_request->set_param( 'meta', [
			'_elementor_data' => wp_json_encode( [ [ 'id' => 'el-1', 'elType' => 'e-flexbox', 'settings' => [], 'elements' => [] ] ] ),
		] );

		try {
			// Act.
			$drop_response = rest_get_server()->dispatch( $drop_request );
			$clean_response = rest_get_server()->dispatch( $clean_request );
		} finally {
			remove_filter( 'user_has_cap', $deny_unfiltered_html );
		}

		$this->act_as_admin_or_network_admin();
		$admin_response = rest_get_server()->dispatch( $drop_request );

		// Assert.
		$this->assertSame( 200, $drop_response->get_status() );
		$this->assertSame( '1', $drop_response->get_headers()[ Elementor_Post_Meta::STRIPPED_CODE_EFFECTS_HEADER ] ?? null );
		$this->assertArrayNotHasKey( Elementor_Post_Meta::STRIPPED_CODE_EFFECTS_HEADER, $clean_response->get_headers() );
		$this->assertArrayNotHasKey( Elementor_Post_Meta::STRIPPED_CODE_EFFECTS_HEADER, $admin_response->get_headers() );
	}

	public function test_rest_meta_write__stripped_header_belongs_only_to_the_request_that_dropped_code() {
		// Arrange.
		$this->act_as_editor();
		$this->revoke_unfiltered_html();
		$data = wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $this->create_code_effect_item( 'new-1', 'alert("xss");' ) ] ) ] );

		$create_request = new \WP_REST_Request( 'POST', '/wp/v2/posts' );
		$create_request->set_param( 'title', 'Stripped header' );
		$create_request->set_param( 'meta', [ '_elementor_data' => $data ] );

		// Act.
		$create_response = rest_get_server()->dispatch( $create_request );
		update_post_meta( $this->post_id, '_elementor_data', wp_slash( $data ) );
		$read_response = rest_get_server()->dispatch( new \WP_REST_Request( 'GET', '/wp/v2/posts/' . $this->post_id ) );

		// Assert.
		$this->assertSame( '1', $create_response->get_headers()[ Elementor_Post_Meta::STRIPPED_CODE_EFFECTS_HEADER ] ?? null );
		$this->assertArrayNotHasKey( Elementor_Post_Meta::STRIPPED_CODE_EFFECTS_HEADER, $read_response->get_headers() );
	}

	public function test_autosave_of_published_post__reports_stripped_code_effects() {
		// Arrange.
		$this->act_as_editor();
		$this->revoke_unfiltered_html();
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );

		// Act.
		$return_data = Plugin::$instance->documents->ajax_save( [
			'editor_post_id' => $post_id,
			'status' => 'autosave',
			'elements' => [ $this->element_with_interactions( 'el-1', [ $this->create_code_effect_item( 'new-1', 'alert("xss");' ) ] ) ],
			'settings' => [],
		] );

		// Assert.
		$this->assertSame( 1, $return_data['code_effects_stripped'] ?? null );
	}

	public function test_document_save_return_data__reports_stripped_code_effects_only_when_dropped() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$untrusted_item = $this->create_code_effect_item( 'new-1', 'alert("xss");' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$this->act_as_editor();
		$this->revoke_unfiltered_html();

		$document = Plugin::$instance->documents->get( $this->post_id, false );

		// Act.
		$document->save( [
			'elements' => [
				$this->element_with_interactions( 'el-1', [ $stored_item, $untrusted_item ] ),
			],
		] );
		$return_data_after_drop = apply_filters( 'elementor/documents/ajax_save/return_data', [ 'status' => 'publish' ], $document );

		$document->save( [
			'elements' => [],
		] );
		$return_data_after_clean_save = apply_filters( 'elementor/documents/ajax_save/return_data', [ 'status' => 'publish' ], $document );

		// Assert.
		$this->assertSame( 1, $return_data_after_drop['code_effects_stripped'] ?? null );
		$this->assertArrayNotHasKey( 'code_effects_stripped', $return_data_after_clean_save );
	}

	public function test_document_save_return_data__does_not_report_stripped_code_effects_to_a_user_who_can_author_code() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$pasted_item = $this->create_code_effect_item( 'pasted-1', 'alert("pasted");' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$document = Plugin::$instance->documents->get( $this->post_id, false );

		// Act.
		$document->save( [ 'elements' => [ $this->element_with_interactions( 'el-1', [ $stored_item, $pasted_item ] ) ] ] );
		$return_data = apply_filters( 'elementor/documents/ajax_save/return_data', [ 'status' => 'publish' ], $document );

		// Assert.
		$this->assertArrayNotHasKey( 'code_effects_stripped', $return_data );
	}

	public function test_document_save_under_rest_api_init__keeps_stored_and_trusted_code_effects_for_editor() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Interactions_Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);

		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$trusted_item = $this->create_code_effect_item( 'trusted-1', 'element.style.color = "red";' );
		$untrusted_item = $this->create_code_effect_item( 'new-1', 'alert("xss");' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$this->act_as_admin();
		$this->revoke_unfiltered_html();

		$trust_filter = function ( $trusted ) use ( $trusted_item ) {
			$trusted['trusted-1'] = $trusted_item;
			return $trusted;
		};
		add_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );

		try {
			$document = Plugin::$instance->documents->get( $this->post_id );

			// Act.
			$saved_result = $document->save( [
				'elements' => [
					$this->element_with_interactions( 'el-1', [ $stored_item, $trusted_item, $untrusted_item ] ),
				],
			] );

			// Assert.
			$this->assertTrue( $saved_result );
			$saved = json_decode( get_post_meta( $this->post_id, '_elementor_data', true ), true );
			$interactions = is_string( $saved[0]['interactions'] )
				? json_decode( $saved[0]['interactions'], true )
				: $saved[0]['interactions'];
			$ids = array_map( fn( $item ) => $item['value']['interaction_id']['value'], $interactions['items'] );
			$this->assertSame( [ 'stored-1', 'trusted-1' ], $ids );
		} finally {
			remove_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );
		}
	}

	public function test_document_save__sanitizes_other_data_written_by_hooks_during_the_save() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$other_post_id = $this->factory()->post->create( [ 'post_type' => 'post' ] );
		$this->act_as_admin();
		$this->revoke_unfiltered_html();
		$untrusted_data = wp_json_encode( [
			$this->element_with_interactions( 'el-2', [ $this->create_code_effect_item( 'new-1', 'alert("xss");' ) ] ),
		] );

		$write_other_post = function ( $meta_id, $post_id, $meta_key ) use ( $other_post_id, $untrusted_data ) {
			if ( $this->post_id === $post_id && '_elementor_data' === $meta_key ) {
				update_post_meta( $other_post_id, '_elementor_data', wp_slash( $untrusted_data ) );
			}
		};
		add_action( 'added_post_meta', $write_other_post, 10, 3 );
		add_action( 'updated_post_meta', $write_other_post, 10, 3 );

		try {
			// Act.
			Plugin::$instance->documents->get( $this->post_id, false )->save( [
				'elements' => [ $this->element_with_interactions( 'el-1', [] ) ],
			] );

			// Assert.
			$this->assertNotEmpty( get_post_meta( $other_post_id, '_elementor_data', true ) );
			$this->assertSame( [], $this->interaction_ids_saved_for( $other_post_id ) );
		} finally {
			remove_action( 'added_post_meta', $write_other_post );
			remove_action( 'updated_post_meta', $write_other_post );
		}
	}

	public function test_document_save_without_elements__does_not_leave_a_validated_mark() {
		// Arrange.
		$this->act_as_admin();
		$document = Plugin::$instance->documents->get( $this->post_id, false );

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'Settings only' ] ] );

		// Assert.
		$this->assertFalse( $this->has_validated_mark( $this->post_id ) );
	}

	public function test_document_save_by_a_user_who_cannot_edit__does_not_leave_a_validated_mark() {
		// Arrange.
		$this->act_as_subscriber();
		$document = Plugin::$instance->documents->get( $this->post_id, false );

		// Act.
		$saved_result = $document->save( [ 'elements' => [ $this->element_with_interactions( 'el-1', [] ) ] ] );

		// Assert.
		$this->assertFalse( $saved_result );
		$this->assertFalse( $this->has_validated_mark( $this->post_id ) );
	}

	private function has_validated_mark( int $document_id ): bool {
		return Interactions_Validated_Save::run_if_marked(
			$document_id,
			self::PROBE_VALUE,
			fn() => Interactions_Validated_Save::is_validated( self::PROBE_VALUE )
		);
	}

	public function test_revision_restore_during_rest__keeps_code_effects_stored_on_the_restored_post_for_editor() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$elements = [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ];
		$this->store_elements( $this->post_id, $elements );
		$revision_id = _wp_put_post_revision( get_post( $this->post_id ) );
		update_metadata( 'post', $revision_id, '_elementor_data', wp_slash( wp_json_encode( $elements ) ) );

		$this->act_as_admin();
		$this->revoke_unfiltered_html();

		// Act.
		Plugin::$instance->db->copy_elementor_meta( $revision_id, $this->post_id );

		// Assert.
		$this->assertSame( [ 'stored-1' ], $this->interaction_ids_saved_for( $this->post_id ) );
	}

	public function test_rest_meta_write__does_not_trust_the_requested_post_code_on_another_post() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_effect_item( 'stored-1', 'element.style.opacity = 1;' );
		$elements = [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ];
		$this->store_elements( $this->post_id, $elements );
		$other_post_id = $this->factory()->post->create( [ 'post_type' => 'post' ] );

		$this->act_as_admin();
		$this->revoke_unfiltered_html();

		$write_other_post = fn() => $this->store_elements( $other_post_id, $elements );
		add_action( 'rest_after_insert_post', $write_other_post );

		try {
			$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
			$request->set_param( 'meta', [ '_elementor_data' => wp_json_encode( $elements ) ] );

			// Act.
			rest_get_server()->dispatch( $request );

			// Assert.
			$this->assertSame( [ 'stored-1' ], $this->interaction_ids_saved_for( $this->post_id ) );
			$this->assertSame( [], $this->interaction_ids_saved_for( $other_post_id ) );
		} finally {
			remove_action( 'rest_after_insert_post', $write_other_post );
		}
	}

	private function store_elements( int $post_id, array $elements ): void {
		update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $elements ) ) );
	}

	private function create_code_ref_item( string $id, string $code ): array {
		$item = $this->create_code_effect_item( $id, $code );
		$hash = Code_Effect_Source_Store::put( $code );
		$item['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code'] = Code_Ref_Prop_Type::make_ref( $hash );

		return $item;
	}

	private function interaction_ids_saved_for( int $post_id ): array {
		$saved = json_decode( get_post_meta( $post_id, '_elementor_data', true ), true );
		$interactions = is_string( $saved[0]['interactions'] ) ? json_decode( $saved[0]['interactions'], true ) : $saved[0]['interactions'];

		return array_map( fn( $item ) => $item['value']['interaction_id']['value'], $interactions['items'] ?? [] );
	}

	public function test_rest_meta_write__keeps_a_stored_code_ref_and_drops_new_and_unknown_code_for_editor() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_ref_item( 'stored-1', 'element.style.opacity = 1;' );
		$new_item = $this->create_code_effect_item( 'new-1', 'alert("xss");' );
		$unknown_ref_item = $this->create_code_effect_item( 'unknown-1', 'x' );
		$unknown_ref_item['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code'] = Code_Ref_Prop_Type::make_ref( Code_Effect_Source_Store::hash_for( 'never stored' ) );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$this->act_as_admin();
		$this->revoke_unfiltered_html();

		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
		$request->set_param( 'meta', [
			'_elementor_data' => wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item, $new_item, $unknown_ref_item ] ) ] ),
		] );

		// Act.
		$response = rest_get_server()->dispatch( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( [ 'stored-1' ], $this->interaction_ids_saved_for( $this->post_id ) );
	}

	public function test_document_save_under_rest_api_init__keeps_a_stored_code_ref_for_editor() {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		$stored_item = $this->create_code_ref_item( 'stored-1', 'element.style.opacity = 1;' );

		update_post_meta(
			$this->post_id,
			'_elementor_data',
			wp_slash( wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ) )
		);

		$this->act_as_admin();
		$this->revoke_unfiltered_html();
		$document = Plugin::$instance->documents->get( $this->post_id, false );

		// Act.
		$document->save( [ 'elements' => [ $this->element_with_interactions( 'el-1', [ $stored_item ] ) ] ] );

		// Assert.
		$this->assertSame( [ 'stored-1' ], $this->interaction_ids_saved_for( $this->post_id ) );
	}

	public function test_rest_meta_write__keeps_trusted_arrow_function_code_under_a_new_interaction_id() {
		// Arrange.
		$this->act_as_admin();
		$this->revoke_unfiltered_html();
		$code = '( { element } ) => { element.style.opacity = 1; }';
		$trusted_item = $this->create_code_effect_item( 'trusted-1', $code );
		$incoming_item = $this->create_code_effect_item( 'copy-1', $code );

		$trust_filter = function ( $trusted ) use ( $trusted_item ) {
			$trusted['trusted-1'] = $trusted_item;
			return $trusted;
		};
		add_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );

		try {
			$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $this->post_id );
			$request->set_param( 'meta', [
				'_elementor_data' => wp_json_encode( [ $this->element_with_interactions( 'el-1', [ $incoming_item ] ) ] ),
			] );

			// Act.
			$response = rest_get_server()->dispatch( $request );

			// Assert.
			$this->assertSame( 200, $response->get_status() );
			$this->assertCount( 1, $this->interaction_ids_saved_for( $this->post_id ) );
		} finally {
			remove_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, $trust_filter );
		}
	}

	private function element_with_interactions( string $id, array $items ): array {
		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'settings' => [],
			'elements' => [],
			'interactions' => wp_json_encode( [
				'items' => $items,
				'version' => 1,
			] ),
		];
	}

	private function create_code_effect_item( string $id, string $code ): array {
		return [
			'$$type' => 'interaction-item',
			'value' => [
				'interaction_id' => [ '$$type' => 'string', 'value' => $id ],
				'trigger' => [ '$$type' => 'string', 'value' => 'load' ],
				'animation' => [
					'$$type' => 'animation-preset-props',
					'value' => [
						'effect' => [ '$$type' => 'string', 'value' => 'code' ],
						'type' => [ '$$type' => 'string', 'value' => 'in' ],
						'timing_config' => [
							'$$type' => 'timing-config',
							'value' => [
								'duration' => [ '$$type' => 'size', 'value' => [ 'size' => 300, 'unit' => 'ms' ] ],
								'delay' => [ '$$type' => 'size', 'value' => [ 'size' => 0, 'unit' => 'ms' ] ],
							],
						],
						'code_effect' => [
							'$$type' => 'code-effect',
							'value' => [
								'options' => [
									'$$type' => 'code-effect-options',
									'value' => [
										[
											'$$type' => 'code-effect-option',
											'value' => [
												'name' => [ '$$type' => 'string', 'value' => 'Test effect' ],
												'fx_version' => [ '$$type' => 'number', 'value' => 1 ],
												'code' => [ '$$type' => 'code', 'value' => $code ],
												'params' => [ '$$type' => 'code-effect-params', 'value' => [] ],
											],
										],
									],
								],
							],
						],
					],
				],
			],
		];
	}

	private function elementor_data_with_destinations( array $destinations ): string {
		$elements = [];

		foreach ( $destinations as $index => $destination ) {
			$elements[] = [
				'id' => 'button-' . $index,
				'elType' => 'widget',
				'widgetType' => 'e-button',
				'settings' => [
					'link' => [
						'$$type' => 'link',
						'value' => [
							'destination' => $destination,
							'isTargetBlank' => false,
							'tag' => 'a',
						],
					],
				],
				'elements' => [],
			];
		}

		return wp_json_encode( $elements );
	}

	private function url_destination( string $url ): array {
		return [
			'$$type' => 'url',
			'value' => $url,
		];
	}

	private function destinations_from( array $elements ): array {
		$destinations = [];

		foreach ( $elements as $element ) {
			$destinations[] = $element['settings']['link']['value']['destination'];
		}

		return $destinations;
	}
}
