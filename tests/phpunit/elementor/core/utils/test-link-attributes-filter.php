<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Utils;

use Elementor\Core\Base\Document;
use Elementor\Core\Utils\Link_Attributes_Filter;
use Elementor\Modules\WpRest\Classes\Elementor_Post_Meta;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Link_Attributes_Filter extends Elementor_Test_Base {

	const BUTTON_ID = 'b1a2c3d';

	const ICON_LIST_ID = 'e4f5a6b';

	public function tearDown(): void {
		Link_Attributes_Filter::set_stored_post_ids( [] );

		parent::tearDown();
	}

	public function test_save__keeps_supported_names_for_contributor() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );
		$attributes = 'title|Learn More,data-id|8, aria-label|Go,rel|noreferrer,style|color:red';

		// Act.
		$this->save_button( $post_id, $attributes );

		// Assert.
		$this->assertSame( $attributes, $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__removes_unsupported_names_for_contributor() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'x-show|open,title|Learn More,srcdoc|a,X-Show|open, x-show |open,data-id|8' );

		// Assert.
		$this->assertSame( 'title|Learn More,data-id|8', $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__keeps_all_names_for_user_with_unfiltered_html() {
		// Arrange.
		$admin = $this->act_as_unfiltered_html_user();
		$post_id = $this->create_post_for( $admin->ID );
		$attributes = 'x-show|open,title|Learn More,x-effect|1';

		// Act.
		$this->save_button( $post_id, $attributes );

		// Assert.
		$this->assertSame( $attributes, $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__removes_unsupported_names_for_administrator_without_unfiltered_html() {
		// Arrange.
		$admin = $this->act_as_admin();
		$post_id = $this->create_post_for( $admin->ID );

		add_filter( 'map_meta_cap', [ $this, 'disallow_unfiltered_html' ], 10, 2 );

		// Act.
		$this->save_button( $post_id, 'x-show|open,title|Learn More' );

		// Assert.
		$this->assertSame( 'title|Learn More', $this->get_stored_button_attributes( $post_id ) );
	}

	public function disallow_unfiltered_html( array $caps, string $cap ): array {
		return 'unfiltered_html' === $cap ? [ 'do_not_allow' ] : $caps;
	}

	public function test_save__keeps_names_already_stored_on_the_element() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		$this->act_as_unfiltered_html_user();
		$this->save_button( $post_id, 'x-show|open,x-effect|1' );

		wp_set_current_user( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'x-show|open,x-effect|1,title|Learn More,x-data|2' );

		// Assert.
		$this->assertSame( 'x-show|open,x-effect|1,title|Learn More', $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__removes_stored_name_when_its_value_changes() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		$this->act_as_unfiltered_html_user();
		$this->save_button( $post_id, 'x-show|open,x-effect|1' );

		wp_set_current_user( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'x-show|closed,x-effect|1' );

		// Assert.
		$this->assertSame( 'x-effect|1', $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__does_not_keep_names_stored_on_another_element() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		$this->act_as_unfiltered_html_user();
		$this->save_button( $post_id, 'x-show|open' );

		wp_set_current_user( $contributor->ID );

		// Act.
		$this->save_elements( $post_id, [
			$this->make_button( 'x-show|open' ),
			$this->make_icon_list( 'x-show|open,title|Item' ),
		] );

		// Assert.
		$stored = $this->get_stored_elements( $post_id );

		$this->assertSame( 'x-show|open', $stored[0]['settings']['link']['custom_attributes'] );
		$this->assertSame( 'title|Item', $stored[1]['settings']['icon_list'][0]['link']['custom_attributes'] );
	}

	public function test_save__filters_links_of_repeater_items() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		// Act.
		$this->save_elements( $post_id, [ $this->make_icon_list( 'x-effect|1,download|file' ) ] );

		// Assert.
		$stored = $this->get_stored_elements( $post_id );

		$this->assertSame( 'download|file', $stored[0]['settings']['icon_list'][0]['link']['custom_attributes'] );
	}

	public function test_save__removes_reserved_data_names_for_contributor() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'data-elementor-lightbox|{},data-e-action-hash|#x,data-action-link|#x,data-id|8' );

		// Assert.
		$this->assertSame( 'data-id|8', $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_rest_update__removes_unsupported_names_and_keeps_stored_ones() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		( new Elementor_Post_Meta() )->register();
		do_action( 'rest_api_init' );

		$this->act_as_unfiltered_html_user();
		$this->save_button( $post_id, 'x-show|open' );

		wp_set_current_user( $contributor->ID );

		$request = new \WP_REST_Request( 'POST', '/wp/v2/posts/' . $post_id );
		$request->set_body_params( [
			'meta' => [
				Document::ELEMENTOR_DATA_META_KEY => wp_json_encode( [
					$this->make_button( 'x-show|open,x-effect|1,title|Learn More' ),
				] ),
			],
		] );

		// Act.
		$response = rest_get_server()->dispatch( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( 'x-show|open,title|Learn More', $this->get_stored_button_attributes( $post_id ) );
	}

	/**
	 * @dataProvider markup_after_json_provider
	 */
	public function test_sanitize_elementor_data__filters_names_when_value_has_markup_after_json( string $suffix ) {
		// Arrange.
		$this->act_as( 'contributor' );
		$value = wp_json_encode( [ $this->make_button( 'x-effect|1,title|Learn More' ) ] ) . $suffix;

		// Act.
		$sanitized = ( new Elementor_Post_Meta() )->sanitize_elementor_data( $value );

		// Assert.
		$elements = json_decode( $sanitized, true );

		$this->assertSame( 'title|Learn More', $elements[0]['settings']['link']['custom_attributes'] );
	}

	public function markup_after_json_provider(): array {
		return [
			'tag' => [ '<x>' ],
			'control character' => [ "\x01" ],
		];
	}

	public function test_save__removes_element_handler_names_for_contributor() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'data-widget_type|text-path.default,data-element_type|widget,data-settings|{},data-id|8' );

		// Assert.
		$this->assertSame( 'data-id|8', $this->get_stored_button_attributes( $post_id ) );
	}

	public function test_save__removes_interactivity_names_for_contributor() {
		// Arrange.
		$contributor = $this->act_as( 'contributor' );
		$post_id = $this->create_post_for( $contributor->ID );

		// Act.
		$this->save_button( $post_id, 'data-wp-bind--href|context.u,data-id|8' );

		// Assert.
		$this->assertSame( 'data-id|8', $this->get_stored_button_attributes( $post_id ) );
	}

	private function act_as_unfiltered_html_user(): \WP_User {
		$admin = $this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( $admin->ID );
		}

		return $admin;
	}

	private function create_post_for( int $user_id ): int {
		$post_id = $this->factory()->post->create( [
			'post_author' => $user_id,
			'post_status' => 'draft',
		] );

		Plugin::$instance->documents->get( $post_id, false )->set_is_built_with_elementor( true );

		return $post_id;
	}

	private function save_button( int $post_id, string $custom_attributes ): void {
		$this->save_elements( $post_id, [ $this->make_button( $custom_attributes ) ] );
	}

	private function save_elements( int $post_id, array $elements ): void {
		$is_saved = Plugin::$instance->documents->get( $post_id, false )->save( [ 'elements' => $elements ] );

		$this->assertTrue( $is_saved );
	}

	private function get_stored_elements( int $post_id ): array {
		return Plugin::$instance->documents->get( $post_id, false )->get_json_meta( Document::ELEMENTOR_DATA_META_KEY );
	}

	private function get_stored_button_attributes( int $post_id ): string {
		return $this->get_stored_elements( $post_id )[0]['settings']['link']['custom_attributes'];
	}

	private function make_button( string $custom_attributes ): array {
		return [
			'id' => self::BUTTON_ID,
			'elType' => 'widget',
			'widgetType' => 'button',
			'settings' => [
				'text' => 'Click here',
				'link' => $this->make_link( $custom_attributes ),
			],
			'elements' => [],
		];
	}

	private function make_icon_list( string $custom_attributes ): array {
		return [
			'id' => self::ICON_LIST_ID,
			'elType' => 'widget',
			'widgetType' => 'icon-list',
			'settings' => [
				'icon_list' => [
					[
						'_id' => 'a1b2c3d',
						'text' => 'List Item',
						'link' => $this->make_link( $custom_attributes ),
					],
				],
			],
			'elements' => [],
		];
	}

	private function make_link( string $custom_attributes ): array {
		return [
			'url' => 'https://example.com',
			'is_external' => '',
			'nofollow' => '',
			'custom_attributes' => $custom_attributes,
		];
	}
}
