<?php
namespace Elementor\Testing\Includes;

use Elementor\Core\Documents_Manager;
use Elementor\Core\Base\Document;
use Elementor\Plugin;
use Elementor\TemplateLibrary\Source_Local;
use Elementor\Testing\Includes\Mocks\Extended_Library_Document;
use Elementor\Testing\Includes\Mocks\Non_Library_Document;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/mocks/extended-library-document.php';
require_once __DIR__ . '/mocks/non-library-document.php';
require_once __DIR__ . '/../../modules/interactions/utils.php';

class Test_Local extends Elementor_Test_Base {
	use \Interactions_Utils;

	const EFFECT_CODE = '({ element }) => { element.dataset.imported = "1"; }';
	const CODE_EFFECT_ITEM_ID = 'code-item';
	const PRESET_ITEM_ID = 'preset-item';
	const DURATION_MS = 600;

	/**
	 * @var \Elementor\TemplateLibrary\Source_Local
	 */
	private $source;

	public function setUp(): void {
		parent::setUp();

		$this->source = $this
			->getMockBuilder( Source_Local::class )
			->setMethods( [ 'is_wp_cli' ] )
			->getMock();
	}

	public function test_maybe_render_blank_state() {
		// Arrange - fake globals.
		global $post_type, $wp_list_table;

		$wp_list_table = _get_list_table( 'WP_Posts_List_Table' , [ 'screen' => 'edit-page' ] );
		$post_type = 'post';

		// Act.
		ob_start();
		$this->source->maybe_render_blank_state( 'bottom', [
			'cpt' => $post_type,
			'post_type' => $post_type,
		] );
		$output = ob_get_clean();

		// Assert
		$this->assertStringContainsString( 'elementor-template-library-add-new', $output );

		// Clean - globals.
		$post_type = null;
		$wp_list_table = null;
	}

	public function test_import_template__keeps_code_effects_for_a_user_with_unfiltered_html() {
		// Arrange
		$this->act_with_unfiltered_html();

		// Act
		$item = $this->import_template_with_code_effect()[0];

		// Assert
		$items = $this->get_template_interaction_items( $item['template_id'] );
		$this->assertArrayHasKey( self::PRESET_ITEM_ID, $items );
		$this->assertArrayHasKey( self::CODE_EFFECT_ITEM_ID, $items );
		$this->assertSame( self::EFFECT_CODE, $this->get_item_code( $items[ self::CODE_EFFECT_ITEM_ID ] ) );
	}

	public function test_import_template__drops_code_effects_but_keeps_presets_without_unfiltered_html() {
		// Arrange
		$this->act_with_unfiltered_html();
		$this->revoke_unfiltered_html();

		// Act
		$item = $this->import_template_with_code_effect()[0];

		// Assert
		$items = $this->get_template_interaction_items( $item['template_id'] );
		$this->assertArrayHasKey( self::PRESET_ITEM_ID, $items );
		$this->assertArrayNotHasKey( self::CODE_EFFECT_ITEM_ID, $items );
	}

	public function test_import_template__keeps_code_effects_after_the_template_is_inserted_into_a_page() {
		// Arrange
		$this->act_with_unfiltered_html();
		$item = $this->import_template_with_code_effect()[0];
		$content = $this->source->get_data( [ 'template_id' => $item['template_id'] ] )['content'];
		$page = Plugin::$instance->documents->create( 'wp-page', [ 'post_title' => 'Target', 'post_status' => 'publish' ] );

		// Act
		$page->save( [ 'elements' => $content ] );

		// Assert
		$items = $this->get_template_interaction_items( $page->get_main_id() );
		$this->assertArrayHasKey( self::CODE_EFFECT_ITEM_ID, $items );
	}

	private function act_with_unfiltered_html(): void {
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
	}

	private function revoke_unfiltered_html(): void {
		add_filter( 'user_has_cap', function ( $caps ) {
			$caps['unfiltered_html'] = false;

			return $caps;
		} );

		if ( is_multisite() ) {
			revoke_super_admin( get_current_user_id() );
		}
	}

	private function create_size_timing_config(): array {
		return [
			'$$type' => 'timing-config',
			'value' => [
				'duration' => [ '$$type' => 'size', 'value' => [ 'size' => self::DURATION_MS, 'unit' => 'ms' ] ],
				'delay' => [ '$$type' => 'size', 'value' => [ 'size' => 0, 'unit' => 'ms' ] ],
			],
		];
	}

	private function import_template_with_code_effect(): array {
		$code_effect_item = $this->create_interaction_item( self::CODE_EFFECT_ITEM_ID, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => [
				'$$type' => 'animation-preset-props',
				'value' => [
					'effect' => [ '$$type' => 'string', 'value' => 'code' ],
					'type' => [ '$$type' => 'string', 'value' => 'in' ],
					'direction' => [ '$$type' => 'string', 'value' => '' ],
					'timing_config' => $this->create_size_timing_config(),
					'code_effect' => $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => self::EFFECT_CODE ] ] ) ], 0 ),
				],
			],
		] );
		$preset_animation = $this->create_animation();
		$preset_animation['value']['timing_config'] = $this->create_size_timing_config();
		$preset_item = $this->create_interaction_item( self::PRESET_ITEM_ID, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $preset_animation,
		] );

		$path = wp_tempnam( 'template.json' );
		file_put_contents( $path, wp_json_encode( [
			'version' => '0.4',
			'title' => 'With code effect',
			'type' => 'page',
			'page_settings' => [],
			'content' => [ [
				'id' => 'imported-el',
				'elType' => 'e-flexbox',
				'settings' => [],
				'styles' => [],
				'elements' => [],
				'interactions' => $this->create_interactions_list( [ $code_effect_item, $preset_item ] ),
			] ],
		] ) );

		$result = $this->source->import_template( 'template.json', $path );
		unlink( $path );

		return $result;
	}

	private function get_template_interaction_items( int $post_id ): array {
		$elements = Plugin::$instance->documents->get( $post_id )->get_json_meta( '_elementor_data' );
		$elements = \Elementor\Modules\Interactions\Code_Effect_Code_Refs::inline_in_elements( $elements );
		$interactions = $elements[0]['interactions'] ?? [];
		$decoded = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;
		$items = [];

		foreach ( $decoded['items'] ?? [] as $item ) {
			$is_code_effect = 'code' === $item['value']['animation']['value']['effect']['value'];
			$items[ $is_code_effect ? self::CODE_EFFECT_ITEM_ID : self::PRESET_ITEM_ID ] = $item;
		}

		return $items;
	}

	private function get_item_code( array $item ): string {
		return $item['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'];
	}

	public function test_save_item__subscribers_cannot_create_template() {
		// Arrange
		$this->act_as_subscriber();

		// Act
		$result = $this->source->save_item( [
			'title' => 'test-title',
			'type' => 'page',
			'content' => [],
			'status' => 'publish',
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertEquals( 'save_error', $result->get_error_code() );
	}

	public function test_save_item__contributors_cannot_publish_templates() {
		// Arrange
		$this->act_as( 'contributor' );

		// Act
		$document_id = $this->source->save_item( [
			'title' => 'test-title',
			'type' => 'page',
			'content' => [],
			'status' => 'publish',
		] );

		// Assert
		$document = Plugin::$instance->documents->get( $document_id );

		$this->assertEquals( 'pending', $document->get_post()->post_status );
	}

	public function test_save_item__contributors_cannot_create_pages() {
		// Arrange
		$this->act_as( 'contributor' );

		// Act
		$result = $this->source->save_item( [
			'title' => 'test-title',
			'type' => 'wp-page',
			'content' => [],
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertEquals( 'invalid_template_type', $result->get_error_code() );
	}

	public function test_save_item__editors_can_create_templates() {
		// Arrange
		$this->act_as_editor();

		// Act
		$document_id = $this->source->save_item( [
			'title' => 'test-title',
			'type' => 'page',
			'content' => [],
		] );

		// Assert
		$document = Plugin::$instance->documents->get( $document_id );

		$this->assertEquals( 'publish', $document->get_post()->post_status );
	}

	public function test_save_item__any_library_document_should_be_supported() {
		// Arrange
		$this->act_as_editor();

		$original_documents_manager = Plugin::$instance->documents;
		Plugin::$instance->documents = new Documents_Manager();

		Plugin::$instance->documents->register_document_type(
			Extended_Library_Document::get_type(),
			Extended_Library_Document::class
		);

		// Act
		$document_id = $this->source->save_item( [
			'title' => 'test-title',
			'type' => Extended_Library_Document::get_type(),
			'content' => [],
		] );

		// Assert
		$document = Plugin::$instance->documents->get( $document_id );

		$this->assertEquals( 'publish', $document->get_post()->post_status );

		// Cleanup
		Plugin::$instance->documents = $original_documents_manager;
	}

	public function test_save_item__non_library_document_should_not_be_supported() {
		// Arrange
		$this->act_as_editor();

		$original_documents_manager = Plugin::$instance->documents;
		Plugin::$instance->documents = new Documents_Manager();

		Plugin::$instance->documents->register_document_type(
			Non_Library_Document::get_type(),
			Non_Library_Document::class
		);

		// Act
		$result = $this->source->save_item( [
			'title' => 'test-title',
			'type' => Non_Library_Document::get_type(),
			'content' => [],
		] );

		// Assert
		$this->assertWPError( $result );

		// Cleanup
		Plugin::$instance->documents = $original_documents_manager;
	}

	public function test_save_item__should_skip_template_type_check_in_cli() {
		// Arrange
		$this->act_as_admin();

		$this->source
			->method( 'is_wp_cli' )
			->willReturn( true );

		// Act
		$document_id = $this->source->save_item( [
			'title' => 'test-title',
			'type' => 'wp-page',
			'content' => [],
		] );

		// Assert
		$document = Plugin::$instance->documents->get( $document_id );

		$this->assertEquals( 'publish', $document->get_post()->post_status );
	}

	public function test_replace_admin_heading_updates_labels_for_template_type() {
		$this->act_as_admin();

		$original_documents_manager = Plugin::$instance->documents;
		Plugin::$instance->documents = new Documents_Manager();
		Plugin::$instance->documents->register_document_type(
			Extended_Library_Document::get_type(),
			Extended_Library_Document::class
		);

		global $pagenow, $typenow, $post_type_object;
		$original_pagenow = $pagenow;
		$original_typenow = $typenow;
		$original_post_type_object = $post_type_object;

		$pagenow = 'edit.php';
		$typenow = Source_Local::CPT;
		$post_type_object = get_post_type_object( Source_Local::CPT );

		$_GET[ Source_Local::TAXONOMY_TYPE_SLUG ] = Extended_Library_Document::get_type();

		$this->source->replace_admin_heading();

		$this->assertEquals( 'Add New Extended Library Document', $post_type_object->labels->add_new );
		$this->assertEquals( 'No Extended Library Documents found', $post_type_object->labels->not_found );

		unset( $_GET[ Source_Local::TAXONOMY_TYPE_SLUG ] );
		$pagenow = $original_pagenow;
		$typenow = $original_typenow;
		$post_type_object = $original_post_type_object;
		Plugin::$instance->documents = $original_documents_manager;
	}

	public function test_admin_import_template_form_uses_template_labels() {
		$this->act_as_admin();
		set_current_screen( 'edit-elementor_library' );

		$original_documents_manager = Plugin::$instance->documents;
		Plugin::$instance->documents = new Documents_Manager();
		Plugin::$instance->documents->register_document_type(
			Extended_Library_Document::get_type(),
			Extended_Library_Document::class
		);

		$_GET[ Source_Local::TAXONOMY_TYPE_SLUG ] = Extended_Library_Document::get_type();

		ob_start();
		$this->source->admin_import_template_form();
		$output = ob_get_clean();

		$this->assertStringContainsString( 'Import Extended Library Documents', $output );
		$this->assertStringContainsString( 'Elementor Extended Library Document JSON file', $output );
		$this->assertStringContainsString( 'Elementor Extended Library Documents', $output );

		unset( $_GET[ Source_Local::TAXONOMY_TYPE_SLUG ] );
		Plugin::$instance->documents = $original_documents_manager;
	}

	public function test_post_row_actions_uses_template_label_for_export() {
		$this->act_as_admin();
		set_current_screen( 'edit-elementor_library' );

		$original_documents_manager = Plugin::$instance->documents;
		Plugin::$instance->documents = new Documents_Manager();
		Plugin::$instance->documents->register_document_type(
			Extended_Library_Document::get_type(),
			Extended_Library_Document::class
		);

		$template_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
		] );
		update_post_meta( $template_id, Document::TYPE_META_KEY, Extended_Library_Document::get_type() );

		$post = get_post( $template_id );
		$actions = $this->source->post_row_actions( [], $post );

		$this->assertArrayHasKey( 'export-template', $actions );
		$this->assertStringContainsString( 'Export Extended Library Document', $actions['export-template'] );

		Plugin::$instance->documents = $original_documents_manager;
	}

	public function test_get_template_ids_for_bulk_export__contributor_keeps_published_items_and_omits_unpublished() {
		// Arrange
		$admin_id = $this->factory()->get_administrator_user()->ID;
		$draft_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'draft',
			'post_author' => $admin_id,
			'post_title' => 'Draft item',
		] );
		$private_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'private',
			'post_author' => $admin_id,
			'post_title' => 'Private item',
		] );
		$published_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'post_author' => $admin_id,
			'post_title' => 'Published item',
		] );
		$published_with_password_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'post_author' => $admin_id,
			'post_password' => 'reader-pass',
			'post_title' => 'Published item with password',
		] );

		$this->act_as( 'contributor' );
		$own_draft_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'draft',
			'post_author' => get_current_user_id(),
			'post_title' => 'Own draft',
		] );

		// Act
		$ids = $this->get_bulk_export_template_ids( [
			$draft_id,
			$private_id,
			$published_id,
			$published_with_password_id,
			$own_draft_id,
		] );

		// Assert
		$this->assertEqualSets( [ $published_id, $own_draft_id ], $ids );
	}

	public function test_export_multiple_templates__contributor_omits_published_item_with_password() {
		// Arrange
		$this->act_as_admin();
		$published_id = $this->create_library_item( 'Published item' );
		$password_id = $this->create_library_item( 'Published item with password', 'reader-pass' );
		$this->act_as( 'contributor' );
		$source = new Bulk_Export_Probe();

		// Act
		$source->export_multiple_templates( [ $published_id, $password_id ] );

		// Assert
		$this->assertNotContains( $this->export_filename( $password_id ), $source->zip_names );
		$this->assertContains( $this->export_filename( $published_id ), $source->zip_names );
	}

	public function test_export_template__contributor_gets_error_for_published_item_with_password() {
		// Arrange
		$this->act_as_admin();
		$password_id = $this->create_library_item( 'Published item with password', 'reader-pass' );
		$this->act_as( 'contributor' );

		// Act
		$result = $this->source->export_template( $password_id );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'template_error', $result->get_error_code() );
	}

	public function test_get_template_ids_for_bulk_export__administrator_keeps_published_item_with_password() {
		// Arrange
		$author_id = $this->factory()->user->create( [ 'role' => 'author' ] );
		$draft_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'draft',
			'post_author' => $author_id,
			'post_title' => 'Draft item',
		] );
		$private_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'private',
			'post_author' => $author_id,
			'post_title' => 'Private item',
		] );
		$published_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'post_author' => $author_id,
			'post_title' => 'Published item',
		] );
		$published_with_password_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'publish',
			'post_author' => $author_id,
			'post_password' => 'reader-pass',
			'post_title' => 'Published item with password',
		] );
		$this->act_as_admin();

		// Act
		$ids = $this->get_bulk_export_template_ids( [
			$draft_id,
			$private_id,
			$published_id,
			$published_with_password_id,
		] );

		// Assert
		$this->assertEqualSets( [ $draft_id, $private_id, $published_id, $published_with_password_id ], $ids );
	}

	public function test_export_multiple_templates__administrator_includes_published_item_with_password() {
		// Arrange
		$this->act_as_admin();
		$published_id = $this->create_library_item( 'Published item' );
		$password_id = $this->create_library_item( 'Published item with password', 'reader-pass' );
		$source = new Bulk_Export_Probe();

		// Act
		$source->export_multiple_templates( [ $published_id, $password_id ] );

		// Assert
		$this->assertContains( $this->export_filename( $password_id ), $source->zip_names );
		$this->assertContains( $this->export_filename( $published_id ), $source->zip_names );
	}

	public function test_export_template__administrator_exports_published_item_with_password() {
		// Arrange
		$this->act_as_admin();
		$password_id = $this->create_library_item( 'Published item with password', 'reader-pass' );
		$source = new Bulk_Export_Probe();

		// Act
		$result = $source->export_template( $password_id );

		// Assert
		$this->assertNotWPError( $result );
		$this->assertStringContainsString( 'Published item with password', $source->served_file );
	}

	public function test_get_template_ids_for_bulk_export__administrator_keeps_another_users_draft() {
		// Arrange
		$author_id = $this->factory()->user->create( [ 'role' => 'author' ] );
		$draft_id = $this->factory()->post->create( [
			'post_type' => Source_Local::CPT,
			'post_status' => 'draft',
			'post_author' => $author_id,
			'post_title' => 'Author draft',
		] );
		$this->act_as_admin();

		// Act
		$ids = $this->get_bulk_export_template_ids( [ $draft_id ] );

		// Assert
		$this->assertSame( [ $draft_id ], $ids );
	}

	private function get_bulk_export_template_ids( array $template_ids ): array {
		$method = new \ReflectionMethod( Source_Local::class, 'get_template_ids_for_bulk_export' );
		$method->setAccessible( true );

		return $method->invoke( $this->source, $template_ids );
	}

	private function create_library_item( string $title, string $password = '' ): int {
		$template_id = $this->source->save_item( [
			'title' => $title,
			'type' => 'page',
			'content' => [
				[
					'id' => 'heading-item',
					'elType' => 'widget',
					'widgetType' => 'heading',
					'settings' => [
						'title' => $title,
					],
					'elements' => [],
				],
			],
		] );

		if ( '' !== $password ) {
			wp_update_post( [
				'ID' => $template_id,
				'post_password' => $password,
			] );
		}

		return $template_id;
	}

	private function export_filename( int $template_id ): string {
		return 'elementor-' . $template_id . '-' . gmdate( 'Y-m-d' ) . '.json';
	}
}

class Bulk_Export_Probe extends Source_Local {

	public $zip_names = [];

	public $served_file = '';

	protected function send_file_headers( $file_name, $file_size ) {
	}

	protected function serve_file( string $file_content ): void {
		$this->served_file = $file_content;
	}

	protected function serve_zip( $zip_complete_path ): void {
		$zip = new \ZipArchive();
		$zip->open( $zip_complete_path );

		for ( $index = 0; $index < $zip->numFiles; $index++ ) {
			$this->zip_names[] = $zip->getNameIndex( $index );
		}

		$zip->close();
	}

	protected function halt_export(): void {
		return;
	}
}
