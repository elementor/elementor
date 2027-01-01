<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Styles;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Widget_Base_Styles;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Widget_Styles;
use Elementor\Modules\DefaultStyles\Atomic_Default_Styles;
use Elementor\Modules\DesignSystemSync\Classes\Stylesheet_Manager;
use Elementor\Modules\DesignSystemSync\Module as Design_System_Sync_Module;
use Elementor\Modules\GlobalClasses\Atomic_Global_Styles;
use Elementor\Modules\GlobalClasses\Global_Classes_Relations;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Clear_Cache_Gating extends Elementor_Test_Base {
	const EXPERIMENT_NAME = 'e_optimized_css_files';

	private $original_state;

	private array $clears = [];

	private array $invalidations = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_state = Plugin::$instance->experiments->get_features( self::EXPERIMENT_NAME )['default'];
		$this->clears = [];
		$this->invalidations = [];

		remove_all_actions( 'elementor/core/files/clear_cache' );
		add_action( 'elementor/atomic-widgets/styles/clear', fn( array $path ) => $this->clears[] = $path );
		add_action( 'elementor/atomic-widgets/styles/invalidate', fn( array $path ) => $this->invalidations[] = $path );
	}

	public function tearDown(): void {
		Plugin::$instance->experiments->set_feature_default_state( self::EXPERIMENT_NAME, $this->original_state );

		parent::tearDown();
	}

	private function set_experiment_state( $state ) {
		Plugin::$instance->experiments->set_feature_default_state( self::EXPERIMENT_NAME, $state );
	}

	private function register_listeners() {
		( new Atomic_Widget_Base_Styles() )->register_hooks();
		( new Atomic_Widget_Styles() )->register_hooks();
		( new Atomic_Default_Styles() )->register_hooks();
		( new Atomic_Global_Styles( new Global_Classes_Relations() ) )->register_hooks();
	}

	public function test_clear_cache__invalidates_without_deleting_files_when_active() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_ACTIVE );
		$this->register_listeners();

		// Act.
		do_action( 'elementor/core/files/clear_cache' );

		// Assert.
		$this->assertSame( [], $this->clears );
		$this->assertContains( [ 'base' ], $this->invalidations );
		$this->assertContains( [ 'local' ], $this->invalidations );
		$this->assertContains( [ 'default' ], $this->invalidations );
		$this->assertContains( [ 'global' ], $this->invalidations );
	}

	public function test_clear_cache__deletes_files_when_inactive() {
		// Arrange.
		$this->set_experiment_state( Experiments_Manager::STATE_INACTIVE );
		$this->register_listeners();

		// Act.
		do_action( 'elementor/core/files/clear_cache' );

		// Assert.
		$this->assertSame( [], $this->invalidations );
		$this->assertContains( [ 'base' ], $this->clears );
		$this->assertContains( [ 'local' ], $this->clears );
		$this->assertContains( [ 'default' ], $this->clears );
		$this->assertContains( [ 'global' ], $this->clears );
	}

	/**
	 * @dataProvider experiment_state_provider
	 */
	public function test_clear_cache__design_system_sync_stylesheet_file( $state, $should_keep_file ) {
		// Arrange.
		$this->set_experiment_state( $state );
		$stylesheet = new Stylesheet_Manager();
		wp_mkdir_p( dirname( $stylesheet->get_path() ) );
		file_put_contents( $stylesheet->get_path(), ':root{}' );
		update_option( Stylesheet_Manager::META_KEY, [ 'time' => time() ] );

		// Act.
		( new Design_System_Sync_Module() )->on_clear_cache();

		// Assert.
		$this->assertSame( $should_keep_file, file_exists( $stylesheet->get_path() ) );
		$this->assertEmpty( ( new Stylesheet_Manager() )->get_meta( 'time' ) );
	}

	public function experiment_state_provider() {
		return [
			'active keeps file' => [ Experiments_Manager::STATE_ACTIVE, true ],
			'inactive deletes file' => [ Experiments_Manager::STATE_INACTIVE, false ],
		];
	}
}
