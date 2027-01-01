<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Files;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Core\Files\Manager;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity_Notifier;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Invalidation_Notifier extends Elementor_Test_Base {
	const EXPERIMENT_NAME = 'e_optimized_css_files';
	const HOOK = 'elementor/core/files/css_invalidated';

	private $original_state;

	private array $events = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_state = Plugin::$instance->experiments->get_features( self::EXPERIMENT_NAME )['default'];
		$this->events = [];
		Cache_Validity_Notifier::reset();
		$this->act_as_admin();

		add_action( self::HOOK, fn( $post_id, $reason ) => $this->events[] = [ $post_id, $reason ], 10, 2 );
	}

	public function tearDown(): void {
		remove_all_actions( self::HOOK );
		$this->set_experiment_state( $this->original_state );

		parent::tearDown();
	}

	private function set_experiment_state( $state ) {
		Plugin::$instance->experiments->set_feature_default_state( self::EXPERIMENT_NAME, $state );
	}

	private function create_css_file_for( $post_id ): string {
		$css = Post_CSS::create( $post_id );
		$path = $css->get_path();

		if ( ! file_exists( $path ) ) {
			wp_mkdir_p( dirname( $path ) );
			file_put_contents( $path, '.a{color:red}' );
		}

		return $path;
	}

	public function test_page_save__fires_hook_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$document = $this->factory()->documents->create_and_get();

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x', 'post_status' => 'publish' ] ] );

		// Assert.
		$this->assertContains( [ $document->get_main_id(), 'document_saved' ], $this->events );
	}

	public function test_template_save__fires_hook_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$template = $this->factory()->documents->create_and_get_template( 'section' );

		// Act.
		$template->save( [ 'settings' => [ 'post_title' => 'x', 'post_status' => 'publish' ] ] );

		// Assert.
		$this->assertContains( [ $template->get_main_id(), 'document_saved' ], $this->events );
	}

	public function test_kit_add_repeater_row__fires_hook_with_kit_id() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$kit = Plugin::$instance->kits_manager->get_active_kit();

		// Act.
		$kit->add_repeater_row( 'custom_colors', [ '_id' => 'abc', 'title' => 'c', 'color' => '#000000' ] );

		// Assert.
		$this->assertContains( [ $kit->get_main_id(), 'kit_saved' ], $this->events );
	}

	public function test_document_save__fires_nothing_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );
		$document = $this->factory()->documents->create_and_get();

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x' ] ] );
		( new Manager() )->clear_cache();

		// Assert.
		$this->assertSame( [], $this->events );
	}

	public function test_document_save__keeps_css_file_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$document = $this->factory()->documents->create_and_get();
		$path = $this->create_css_file_for( $document->get_main_id() );

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x' ] ] );

		// Assert.
		$this->assertFileExists( $path );
		$this->assertEmpty( Post_CSS::create( $document->get_main_id() )->get_meta( 'time' ) );
	}

	public function test_document_save__deletes_css_file_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );
		$document = $this->factory()->documents->create_and_get();
		$path = $this->create_css_file_for( $document->get_main_id() );

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x' ] ] );

		// Assert.
		$this->assertFileDoesNotExist( $path );
	}

	public function test_clear_cache__fires_site_wide_hook_once_per_request_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$manager = new Manager();

		// Act.
		$manager->clear_cache();
		$manager->clear_cache();

		// Assert.
		$this->assertSame( [ [ null, 'clear_cache' ] ], $this->events );
	}

	public function test_draft_save__does_not_fire_hook() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$document = $this->factory()->documents->create_and_get( [ 'post_status' => 'draft' ] );

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'draft-title' ] ] );

		// Assert.
		$this->assertSame( [], $this->events );
	}

	public function test_autosave__does_not_fire_hook() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$document = $this->factory()->documents->create_and_get();
		$autosave = $document->get_autosave( 0, true );
		$this->events = [];

		// Act.
		$autosave->save( [ 'settings' => [ 'post_title' => 'autosave-title' ] ] );

		// Assert.
		$this->assertSame( [], $this->events );
	}

	public function test_cache_validity_invalidate__local_styles_fire_hook_once() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$cache_validity = new Cache_Validity();
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$preview_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );

		// Act.
		$cache_validity->invalidate( [ 'local', $post_id ] );
		$cache_validity->invalidate( [ 'local', $post_id ] );
		$cache_validity->invalidate( [ 'local', $preview_post_id, 'preview' ] );

		// Assert.
		$this->assertSame( [ [ $post_id, 'local_styles' ] ], $this->events );
	}

	public function test_cache_validity_invalidate__global_styles_fire_expected_hooks() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$cache_validity = new Cache_Validity();
		$global_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$preview_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$component_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$template_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$popup_post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );

		// Act.
		$cache_validity->invalidate( [ 'global' ] );
		$cache_validity->invalidate( [ 'global', $global_post_id ] );
		$cache_validity->invalidate( [ 'global', $preview_post_id, 'preview' ] );
		$cache_validity->invalidate( [ 'base' ] );
		$cache_validity->invalidate( [ 'default' ] );
		$cache_validity->invalidate( [ 'widget', 'acme/badge' ] );
		$cache_validity->invalidate( [ 'component-styles-related-posts', $component_post_id ] );
		$cache_validity->invalidate( [ 'template-styles-related-posts', $template_post_id ] );
		$cache_validity->invalidate( [ 'popup-trigger-styles-related-posts', $popup_post_id ] );

		// Assert.
		$this->assertSame(
			[
				[ null, 'global_classes' ],
				[ $global_post_id, 'global_classes' ],
				[ null, 'base_styles' ],
				[ null, 'default_styles' ],
				[ null, 'widget_styles' ],
				[ $component_post_id, 'component_styles' ],
				[ $template_post_id, 'template_styles' ],
				[ $popup_post_id, 'popup_trigger_styles' ],
			],
			$this->events
		);
	}

	public function test_cache_validity_invalidate__fires_nothing_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );

		// Act.
		( new Cache_Validity() )->invalidate( [ 'local', 12 ] );
		( new Cache_Validity() )->invalidate( [ 'base' ] );

		// Assert.
		$this->assertSame( [], $this->events );
	}
}
