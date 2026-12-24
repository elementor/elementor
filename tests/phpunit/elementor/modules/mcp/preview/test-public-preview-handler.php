<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp\Preview;

use Elementor\Core\Base\Document;
use Elementor\Core\Base\Elements_Iteration_Actions\Assets;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Cache;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Class_Names;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Mcp\Preview\Preview_Token;
use Elementor\Modules\Mcp\Preview\Public_Preview_Handler;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/../../composite-widgets/fixtures/composite-widget-id.php';

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Public_Preview_Handler extends Elementor_Test_Base {

	const LIVE_COLOR = '#111111';
	const STAGED_COLOR = '#222222';
	const MIGRATIONS_MANIFEST_HASH = 'manifest-hash';
	const ICON_BUTTON_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';
	const ICON_BUTTON_ROOT_PART = 'root';
	const ICON_BUTTON_LABEL_PART = 'label';
	const ICON_POSITION_PRESET = 'icon_position';
	const LIVE_ICON_POSITION = 'right';
	const STAGED_ICON_POSITION = 'left';

	private Public_Preview_Handler $handler;

	public function setUp(): void {
		parent::setUp();

		$this->handler = new Public_Preview_Handler();
	}

	public function tearDown(): void {
		unset( $_GET[ Preview_Token::QUERY_ARG ] );
		$this->remove_handler_filters();

		parent::tearDown();
	}

	public function test_no_token__does_nothing() {
		$post_id = $this->create_snapshot_post( 'live' );
		$wp = new \WP();

		$this->handler->maybe_activate( $wp );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function test_invalid_token__does_nothing() {
		$post_id = $this->create_snapshot_post( 'live' );
		$_GET[ Preview_Token::QUERY_ARG ] = 'garbage.token';

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function test_expired_token__does_nothing() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() - 10, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function test_missing_post__does_nothing() {
		$non_existent_post_id = 999999;
		$revision_id = $this->factory()->post->create( [
			'post_type' => 'revision',
			'post_parent' => $non_existent_post_id,
			'post_status' => 'inherit',
		] );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $non_existent_post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $non_existent_post_id, '_elementor_data', true ) );
	}

	public function test_non_elementor_post__does_nothing() {
		$post_id = $this->factory()->post->create( [ 'post_status' => 'draft' ] );
		$revision_id = $this->factory()->post->create( [
			'post_type' => 'revision',
			'post_parent' => $post_id,
			'post_status' => 'inherit',
		] );
		update_metadata( 'post', $revision_id, '_elementor_data', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function test_revision_parent_mismatch__does_nothing() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$other_post_id = $this->factory()->post->create();
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $other_post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $other_post_id, '_elementor_data', true ) );
	}

	public function test_valid_token__returns_revision_meta_for_parent_post() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertSame( [ 'snapshot' ], $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function test_valid_token__falls_through_when_revision_has_no_value_for_key() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_elementor_pro_version', true ) );
	}

	public function test_valid_token__ignores_other_post_ids() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$other_id = $this->factory()->post->create();

		$this->assertNull( $this->handler->filter_post_metadata( null, $other_id, '_elementor_data', true ) );
	}

	public function test_valid_token__does_not_override_unrelated_meta_keys() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$this->handler->maybe_activate( new \WP() );

		$this->assertNull( $this->handler->filter_post_metadata( null, $post_id, '_thumbnail_id', true ) );
	}

	public function test_valid_token__rewrites_query_vars() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );

		$wp = new \WP();
		$this->handler->maybe_activate( $wp );

		$this->assertSame( $post_id, $wp->query_vars['p'] );
		$this->assertContains( 'draft', $wp->query_vars['post_status'] );
	}

	public function test_valid_token__query_vars_filter_can_replace_the_main_query() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );
		$received = [];
		$filter = function ( $query_vars, $post ) use ( &$received ) {
			$received = [ $query_vars, $post ];

			return [ 'page_id' => 42 ];
		};
		add_filter( 'elementor/mcp/preview/query_vars', $filter, 10, 2 );

		$wp = new \WP();
		$this->handler->maybe_activate( $wp );
		remove_filter( 'elementor/mcp/preview/query_vars', $filter, 10 );

		$this->assertSame( [ 'page_id' => 42 ], $wp->query_vars );
		$this->assertSame( $post_id, $received[0]['p'] );
		$this->assertSame( $post_id, $received[1]->ID );
	}

	public function test_valid_token__announces_activation_before_the_query_is_rewritten() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );
		$calls = [];
		$on_activated = function ( ...$args ) use ( &$calls ) {
			$calls[] = [ 'activated', $args[0]->ID, count( $args ) ];
		};
		$on_query_vars = function ( $query_vars ) use ( &$calls ) {
			$calls[] = [ 'query_vars' ];

			return $query_vars;
		};
		add_action( 'elementor/mcp/preview/activated', $on_activated, 10, 2 );
		add_filter( 'elementor/mcp/preview/query_vars', $on_query_vars );

		$this->handler->maybe_activate( new \WP() );
		remove_action( 'elementor/mcp/preview/activated', $on_activated, 10 );
		remove_filter( 'elementor/mcp/preview/query_vars', $on_query_vars );

		$this->assertSame( [ [ 'activated', $post_id, 1 ], [ 'query_vars' ] ], $calls );
	}

	public function test_valid_token__previewed_document_keeps_revision_meta_when_main_query_is_replaced() {
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + 3600, Preview_Token::secret() );
		$filter = fn() => [ 'page_id' => 42 ];
		add_filter( 'elementor/mcp/preview/query_vars', $filter );

		$this->handler->maybe_activate( new \WP() );
		remove_filter( 'elementor/mcp/preview/query_vars', $filter );

		$this->assertSame( [ 'snapshot' ], $this->handler->filter_post_metadata( null, $post_id, '_elementor_data', true ) );
	}

	public function render_state_meta_keys(): array {
		return [
			'post css' => [ Post_CSS::META_KEY ],
			'element cache' => [ Document::CACHE_META_KEY ],
			'page assets' => [ Assets::ASSETS_META_KEY ],
			'interactions cache' => [ Interactions_Postmeta::META_KEY ],
		];
	}

	/**
	 * @dataProvider render_state_meta_keys
	 */
	public function test_valid_token__render_state_ignores_live_and_snapshot_values( string $meta_key ) {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		update_post_meta( $post_id, $meta_key, 'live-value' );
		update_metadata( 'post', $revision_id, $meta_key, 'snapshot-value' );

		// Act.
		$this->activate_preview( $post_id, $revision_id );

		// Assert.
		$this->assertSame( '', get_post_meta( $post_id, $meta_key, true ) );
		$this->assertSame( [], get_post_meta( $post_id, $meta_key, false ) );
	}

	/**
	 * @dataProvider render_state_meta_keys
	 */
	public function test_valid_token__render_state_writes_stay_in_the_request( string $meta_key ) {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		update_post_meta( $post_id, $meta_key, 'live-value' );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		$is_updated = update_post_meta( $post_id, $meta_key, 'preview-value' );

		// Assert.
		$this->assertTrue( $is_updated );
		$this->assertSame( 'preview-value', get_post_meta( $post_id, $meta_key, true ) );
		$this->assertSame( 'live-value', $this->get_stored_meta( $post_id, $meta_key ) );
	}

	/**
	 * @dataProvider render_state_meta_keys
	 */
	public function test_valid_token__render_state_deletes_stay_in_the_request( string $meta_key ) {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		update_post_meta( $post_id, $meta_key, 'live-value' );
		$this->activate_preview( $post_id, $revision_id );
		update_post_meta( $post_id, $meta_key, 'preview-value' );

		// Act.
		delete_post_meta( $post_id, $meta_key );

		// Assert.
		$this->assertSame( '', get_post_meta( $post_id, $meta_key, true ) );
		$this->assertSame( 'live-value', $this->get_stored_meta( $post_id, $meta_key ) );
	}

	public function test_valid_token__live_migration_state_does_not_skip_snapshot_migration() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		Migrations_Cache::mark_as_migrated( $post_id, Document::ELEMENTOR_DATA_META_KEY, self::MIGRATIONS_MANIFEST_HASH );

		// Act.
		$this->activate_preview( $post_id, $revision_id );

		// Assert.
		$this->assertFalse( Migrations_Cache::is_migrated( $post_id, Document::ELEMENTOR_DATA_META_KEY, self::MIGRATIONS_MANIFEST_HASH ) );
	}

	public function test_valid_token__migration_state_writes_stay_in_the_request() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		Migrations_Cache::mark_as_migrated( $post_id, Document::ELEMENTOR_DATA_META_KEY, self::MIGRATIONS_MANIFEST_HASH );

		// Assert.
		$this->assertTrue( Migrations_Cache::is_migrated( $post_id, Document::ELEMENTOR_DATA_META_KEY, self::MIGRATIONS_MANIFEST_HASH ) );
		$this->assertSame( 0, $this->count_stored_migration_states( $post_id ) );
	}

	public function test_valid_token__snapshot_key_writes_do_not_reach_the_live_post() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		update_post_meta( $post_id, '_elementor_data', 'rewritten' );

		// Assert.
		$this->assertSame( 'rewritten', get_post_meta( $post_id, '_elementor_data', true ) );
		$this->assertSame( 'live', $this->get_stored_meta( $post_id, '_elementor_data' ) );
	}

	public function test_valid_token__snapshot_key_writes_read_back_like_a_db_round_trip() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$other_id = $this->create_snapshot_post( 'other' );
		$json_with_escaped_quotes = wp_json_encode( [ 'title' => 'Say "hi"' ] );
		update_post_meta( $other_id, '_elementor_data', wp_slash( $json_with_escaped_quotes ) );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		update_post_meta( $post_id, '_elementor_data', wp_slash( $json_with_escaped_quotes ) );

		// Assert.
		$this->assertSame( $json_with_escaped_quotes, get_post_meta( $post_id, '_elementor_data', true ) );
		$this->assertSame( $this->get_stored_meta( $other_id, '_elementor_data' ), get_post_meta( $post_id, '_elementor_data', true ) );
	}

	public function test_valid_token__writes_to_other_posts_are_stored() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$other_id = $this->create_snapshot_post( 'other' );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		update_post_meta( $other_id, Document::CACHE_META_KEY, 'other-cache' );

		// Assert.
		$this->assertSame( 'other-cache', $this->get_stored_meta( $other_id, Document::CACHE_META_KEY ) );
	}

	public function test_valid_token__autosave_token_reads_the_autosave() {
		// Arrange.
		$post_id = $this->create_snapshot_post( 'live' );
		$autosave_id = $this->create_autosave_of( $post_id, 'staged' );

		// Act.
		$this->activate_preview( $post_id, $autosave_id );

		// Assert.
		$this->assertSame( 'staged', get_post_meta( $post_id, '_elementor_data', true ) );
	}

	public function test_valid_token__custom_attributes_trust_follows_the_snapshot_editor() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$admin_id = $this->factory()->user->create( [ 'role' => 'administrator' ] );
		$author_id = $this->factory()->user->create( [ 'role' => 'author' ] );
		update_metadata( 'post', $post_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $admin_id );
		update_metadata( 'post', $revision_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $author_id );

		// Act.
		$this->activate_preview( $post_id, $revision_id );

		// Assert.
		$this->assertFalse( Custom_Attributes_Trust::is_post_trusted( $post_id ) );
	}

	public function test_valid_token__only_previewed_post_css_is_printed_inline() {
		// Arrange.
		update_option( 'elementor_css_print_method', 'external' );
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );
		$other_id = $this->create_snapshot_post( 'other' );
		$this->activate_preview( $post_id, $revision_id );

		// Act.
		do_action( 'elementor/css-file/before_enqueue', new Post_CSS( $other_id ) );
		$other_print_method = get_option( 'elementor_css_print_method' );
		do_action( 'elementor/css-file/after_enqueue', new Post_CSS( $other_id ) );

		do_action( 'elementor/css-file/before_enqueue', new Post_CSS( $post_id ) );
		$previewed_print_method = get_option( 'elementor_css_print_method' );
		do_action( 'elementor/css-file/after_enqueue', new Post_CSS( $post_id ) );

		// Assert.
		$this->assertSame( 'external', $other_print_method );
		$this->assertSame( 'internal', $previewed_print_method );
		$this->assertSame( 'external', get_option( 'elementor_css_print_method' ) );
	}

	public function test_valid_token__render_prints_preview_css_inline_and_leaves_live_css_untouched() {
		// Arrange.
		update_option( 'elementor_css_print_method', 'external' );
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $this->make_heading_elements( self::LIVE_COLOR ) ) ) );

		$live_css = new Post_CSS( $post_id );
		$live_css->update();
		$live_css_contents = file_get_contents( $live_css->get_path() );
		$live_css_meta = $this->get_stored_meta( $post_id, Post_CSS::META_KEY );
		$post_css_files_pattern = dirname( $live_css->get_path() ) . "/post-{$post_id}*.css";
		$post_css_files = glob( $post_css_files_pattern );

		$autosave_id = $this->create_autosave_of( $post_id, wp_json_encode( $this->make_heading_elements( self::STAGED_COLOR ) ) );
		$this->activate_preview( $post_id, $autosave_id );

		// Act.
		ob_start();
		Plugin::$instance->frontend->get_builder_content( $post_id );
		ob_end_clean();

		// Assert.
		$preview_css_meta = get_post_meta( $post_id, Post_CSS::META_KEY, true );
		$this->assertSame( Post_CSS::CSS_STATUS_INLINE, $preview_css_meta['status'] );
		$this->assertStringContainsString( self::STAGED_COLOR, $preview_css_meta['css'] );
		$this->assertStringNotContainsString( self::LIVE_COLOR, $preview_css_meta['css'] );
		$this->assertSame( $post_css_files, glob( $post_css_files_pattern ) );
		$this->assertSame( $live_css_contents, file_get_contents( $live_css->get_path() ) );
		$this->assertSame( $live_css_meta, $this->get_stored_meta( $post_id, Post_CSS::META_KEY ) );
		$this->assertNull( $this->get_stored_meta( $post_id, Document::CACHE_META_KEY ) );
	}

	public function test_valid_token__composite_widget_renders_revision_preset_and_live_keeps_its_own() {
		// Arrange.
		new Composite_Widgets_Module();
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( $this->make_icon_button_elements( self::LIVE_ICON_POSITION ) ) ) );
		$live_preset_class = $this->get_root_preset_class( self::LIVE_ICON_POSITION );
		$staged_preset_class = $this->get_root_preset_class( self::STAGED_ICON_POSITION );
		$live_html_before_preview = $this->render_builder_content( $post_id );

		$autosave_id = $this->create_autosave_of( $post_id, wp_json_encode( $this->make_icon_button_elements( self::STAGED_ICON_POSITION ) ) );
		$this->activate_preview( $post_id, $autosave_id );

		// Act.
		$preview_html = $this->render_builder_content( $post_id );
		$this->remove_handler_filters();
		$live_html_after_preview = $this->render_builder_content( $post_id );

		// Assert.
		$this->assertStringContainsString( $live_preset_class, $live_html_before_preview );
		$this->assertStringContainsString( $staged_preset_class, $preview_html );
		$this->assertStringNotContainsString( $live_preset_class, $preview_html );
		$this->assertStringContainsString( $live_preset_class, $live_html_after_preview );
		$this->assertStringNotContainsString( $staged_preset_class, $live_html_after_preview );
	}

	public function test_valid_token__atomic_styles_render_in_request() {
		// Arrange.
		[ $post_id, $revision_id ] = $this->create_post_and_revision( 'live', 'snapshot' );

		// Act.
		$this->activate_preview( $post_id, $revision_id );

		// Assert.
		$this->assertFalse( Atomic_Styles_Manager::instance()->is_persistent() );
	}

	public function test_invalid_token__atomic_styles_stay_persistent() {
		// Arrange.
		$_GET[ Preview_Token::QUERY_ARG ] = 'not-a-token';

		// Act.
		$this->handler->maybe_activate( new \WP() );

		// Assert.
		$this->assertTrue( Atomic_Styles_Manager::instance()->is_persistent() );
	}

	private function make_heading_elements( string $color ): array {
		return [
			[
				'id' => 'section1',
				'elType' => 'section',
				'settings' => [],
				'elements' => [
					[
						'id' => 'column1',
						'elType' => 'column',
						'settings' => [ '_column_size' => 100 ],
						'elements' => [
							[
								'id' => 'heading1',
								'elType' => 'widget',
								'widgetType' => 'heading',
								'settings' => [
									'title' => 'Heading',
									'title_color' => $color,
								],
								'elements' => [],
							],
						],
					],
				],
			],
		];
	}

	private function make_icon_button_elements( string $icon_position ): array {
		return [
			[
				'id' => 'root1',
				'elType' => 'e-flexbox',
				'part' => self::ICON_BUTTON_ROOT_PART,
				'widget' => [
					'id' => self::ICON_BUTTON_ID,
					'version' => 1,
					'values' => [ 'presets' => [ self::ICON_POSITION_PRESET => $icon_position ] ],
				],
				'settings' => [],
				'elements' => [
					[
						'id' => 'label1',
						'elType' => 'widget',
						'widgetType' => 'e-paragraph',
						'part' => self::ICON_BUTTON_LABEL_PART,
						'settings' => [
							'paragraph' => [ '$$type' => 'string', 'value' => 'Click me' ],
						],
						'elements' => [],
					],
				],
			],
		];
	}

	private function get_root_preset_class( string $icon_position ): string {
		return Widget_Style_Class_Names::get_preset_option_class_name(
			self::ICON_BUTTON_ID,
			self::ICON_BUTTON_ROOT_PART,
			self::ICON_POSITION_PRESET,
			$icon_position
		);
	}

	private function render_builder_content( int $post_id ): string {
		ob_start();
		$html = Plugin::$instance->frontend->get_builder_content( $post_id );
		ob_end_clean();

		return $html;
	}

	private function remove_handler_filters(): void {
		remove_action( 'elementor/css-file/before_enqueue', [ $this->handler, 'maybe_print_css_inline' ], 10 );
		remove_action( 'elementor/css-file/after_enqueue', [ $this->handler, 'restore_css_print_method' ], 10 );
		$this->handler->restore_css_print_method();
		$this->restore_atomic_styles_persistence();
		remove_filter( 'get_post_metadata', [ $this->handler, 'filter_post_metadata' ], 10 );
		remove_filter( 'add_post_metadata', [ $this->handler, 'filter_write_post_metadata' ], 10 );
		remove_filter( 'update_post_metadata', [ $this->handler, 'filter_write_post_metadata' ], 10 );
		remove_filter( 'delete_post_metadata', [ $this->handler, 'filter_delete_post_metadata' ], 10 );
		remove_filter( 'posts_results', [ $this->handler, 'filter_posts_results' ], 10 );
		remove_filter( 'the_preview', [ $this->handler, 'filter_the_preview' ], 10 );
	}

	private function restore_atomic_styles_persistence(): void {
		$is_persistent = new \ReflectionProperty( Atomic_Styles_Manager::class, 'is_persistent' );
		$is_persistent->setAccessible( true );
		$is_persistent->setValue( Atomic_Styles_Manager::instance(), true );
	}

	private function get_stored_meta( int $post_id, string $meta_key ) {
		global $wpdb;

		return $wpdb->get_var( $wpdb->prepare(
			"SELECT meta_value FROM {$wpdb->postmeta} WHERE post_id = %d AND meta_key = %s",
			$post_id,
			$meta_key
		) );
	}

	private function count_stored_migration_states( int $post_id ): int {
		global $wpdb;

		return (int) $wpdb->get_var( $wpdb->prepare(
			"SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE post_id = %d AND meta_key LIKE %s",
			$post_id,
			$wpdb->esc_like( '_elementor_migrations_state_' ) . '%'
		) );
	}

	private function activate_preview( int $post_id, int $revision_id ): void {
		$_GET[ Preview_Token::QUERY_ARG ] = Preview_Token::encode( $post_id, $revision_id, time() + HOUR_IN_SECONDS, Preview_Token::secret() );
		$this->handler->maybe_activate( new \WP() );
	}

	private function create_autosave_of( int $post_id, string $data ): int {
		$autosave_id = $this->factory()->post->create( [
			'post_type' => 'revision',
			'post_parent' => $post_id,
			'post_status' => 'inherit',
			'post_name' => "{$post_id}-autosave-v1",
		] );
		update_metadata( 'post', $autosave_id, '_elementor_edit_mode', 'builder' );
		update_metadata( 'post', $autosave_id, '_elementor_data', $data );

		return $autosave_id;
	}

	private function create_snapshot_post( string $data ): int {
		$post_id = $this->factory()->post->create( [ 'post_status' => 'draft' ] );
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_data', $data );

		return $post_id;
	}

	private function create_post_and_revision( string $live_data, string $revision_data ): array {
		$post_id = $this->create_snapshot_post( $live_data );
		$revision_id = $this->factory()->post->create( [
			'post_type' => 'revision',
			'post_parent' => $post_id,
			'post_status' => 'inherit',
		] );
		update_metadata( 'post', $revision_id, '_elementor_data', $revision_data );

		return [ $post_id, $revision_id ];
	}
}
