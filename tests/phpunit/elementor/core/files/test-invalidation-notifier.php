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
	const DOCUMENT_HOOK = 'elementor/core/files/css_invalidated';
	const ALL_HOOK = 'elementor/core/files/css_invalidated_all';

	private $original_state;

	private array $document_events = [];

	private array $all_events = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_state = Plugin::$instance->experiments->get_features( self::EXPERIMENT_NAME )['default'];
		$this->document_events = [];
		$this->all_events = [];
		Cache_Validity_Notifier::reset();
		$this->act_as_admin();

		add_action( self::DOCUMENT_HOOK, fn( $post_id, $reason ) => $this->document_events[] = [ $post_id, $reason ], 10, 2 );
		add_action( self::ALL_HOOK, fn( $reason ) => $this->all_events[] = $reason );
	}

	public function tearDown(): void {
		remove_all_actions( self::DOCUMENT_HOOK );
		remove_all_actions( self::ALL_HOOK );
		$this->set_experiment_state( $this->original_state );

		parent::tearDown();
	}

	private function set_experiment_state( $state ) {
		Plugin::$instance->experiments->set_feature_default_state( self::EXPERIMENT_NAME, $state );
	}

	private function create_css_file_for( $post_id ): string {
		$css = Post_CSS::create( $post_id );
		$css->update();
		$path = $css->get_path();

		if ( ! file_exists( $path ) ) {
			wp_mkdir_p( dirname( $path ) );
			file_put_contents( $path, '.a{color:red}' );
		}

		return $path;
	}

	public function test_page_save__fires_document_hook_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$document = $this->factory()->documents->create_and_get();

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x' ] ] );

		// Assert.
		$this->assertContains( [ $document->get_main_id(), 'document_saved' ], $this->document_events );
	}

	public function test_template_save__fires_document_hook_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$template = $this->factory()->documents->create_and_get_template( 'section' );

		// Act.
		$template->save( [ 'settings' => [ 'post_title' => 'x' ] ] );

		// Assert.
		$this->assertContains( [ $template->get_main_id(), 'document_saved' ], $this->document_events );
	}

	public function test_kit_add_repeater_row__fires_document_hook_with_kit_id() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$kit = Plugin::$instance->kits_manager->get_active_kit();

		// Act.
		$kit->add_repeater_row( 'custom_colors', [ '_id' => 'abc', 'title' => 'c', 'color' => '#000000' ] );

		// Assert.
		$this->assertContains( [ $kit->get_main_id(), 'kit_saved' ], $this->document_events );
	}

	public function test_document_save__fires_nothing_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );
		$document = $this->factory()->documents->create_and_get();

		// Act.
		$document->save( [ 'settings' => [ 'post_title' => 'x' ] ] );
		( new Manager() )->clear_cache();

		// Assert.
		$this->assertSame( [], $this->document_events );
		$this->assertSame( [], $this->all_events );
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
		$this->assertSame( 1, count( array_keys( $this->all_events, 'clear_cache', true ) ) );
	}

	public function test_cache_validity_invalidate__local_styles_fire_document_hook_once() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->invalidate( [ 'local', 12 ] );
		$cache_validity->invalidate( [ 'local', 12 ] );
		$cache_validity->invalidate( [ 'local', 13, 'preview' ] );

		// Assert.
		$this->assertSame( [ [ 12, 'local_styles' ] ], $this->document_events );
	}

	public function test_cache_validity_invalidate__global_styles_fire_expected_hooks() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$cache_validity = new Cache_Validity();

		// Act.
		$cache_validity->invalidate( [ 'global' ] );
		$cache_validity->invalidate( [ 'global', 5 ] );
		$cache_validity->invalidate( [ 'global', 6, 'preview' ] );
		$cache_validity->invalidate( [ 'base' ] );
		$cache_validity->invalidate( [ 'default' ] );
		$cache_validity->invalidate( [ 'widget', 'acme/badge' ] );
		$cache_validity->invalidate( [ 'component-styles-related-posts', 9 ] );

		// Assert.
		$this->assertSame( [ 'global_classes', 'base_styles', 'default_styles', 'widget_styles' ], $this->all_events );
		$this->assertSame( [ [ 5, 'global_classes' ], [ 9, 'component_styles' ] ], $this->document_events );
	}

	public function test_cache_validity_invalidate__fires_nothing_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );

		// Act.
		( new Cache_Validity() )->invalidate( [ 'local', 12 ] );
		( new Cache_Validity() )->invalidate( [ 'base' ] );

		// Assert.
		$this->assertSame( [], $this->document_events );
		$this->assertSame( [], $this->all_events );
	}
}
