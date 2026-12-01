<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\GuidedTours;

use Elementor\Includes\EditorAssetsAPI;
use Elementor\Modules\GuidedTours\Module;
use Elementor\Modules\GuidedTours\Progress_Manager;
use Elementor\Modules\GuidedTours\Tours_Repository;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Module extends Elementor_Test_Base {
	private array $responses = [];

	public function setUp(): void {
		parent::setUp();

		$this->responses = [];

		add_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10, 3 );
	}

	public function mock_http_request( $preempt, $args, $url ) {
		if ( ! isset( $this->responses[ $url ] ) ) {
			return new \WP_Error( 'not_found', 'No response configured.' );
		}

		return [
			'body' => wp_json_encode( $this->responses[ $url ] ),
			'response' => [ 'code' => \WP_Http::OK ],
		];
	}

	public function tearDown(): void {
		remove_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10 );
		delete_user_meta( get_current_user_id(), Progress_Manager::USER_META_KEY );
		wp_deregister_script( 'elementor-guided-tours' );
		wp_dequeue_script( 'elementor-guided-tours' );
		wp_dequeue_script( 'elementor-guided-tours-driver' );
		wp_dequeue_style( 'elementor-guided-tours' );
		wp_dequeue_style( 'elementor-guided-tours-driver' );
		set_current_screen( 'front' );

		parent::tearDown();
	}

	public function test_enqueue_assets__enqueues_for_eligible_administrator(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'dashboard' );
		$repository = new Tours_Repository_Stub( $this->get_tour() );
		$module = new Module( $repository, new Progress_Manager_Stub() );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertTrue( wp_script_is( 'elementor-guided-tours-driver', 'enqueued' ) );
		$this->assertSame( 1, $repository->calls );
	}

	public function test_enqueue_editor_assets__enqueues_for_eligible_administrator(): void {
		// Arrange.
		$this->act_as_admin();
		$repository = new Tours_Repository_Stub( $this->get_editor_tour() );
		$module = new Module( $repository, new Progress_Manager_Stub() );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertSame( 1, $repository->calls );
	}

	public function test_enqueue_assets__does_not_fetch_or_enqueue_for_non_administrator(): void {
		// Arrange.
		$this->act_as_subscriber();
		set_current_screen( 'dashboard' );
		$repository = new Tours_Repository_Stub( $this->get_tour() );
		$module = new Module( $repository, new Progress_Manager_Stub() );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertFalse( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertSame( 0, $repository->calls );
	}

	public function test_editor_invites_when_tour_has_invitation_and_no_progress(): void {
		// Arrange.
		$this->act_as_admin();
		$this->set_remote_tours( [ $this->get_remote_editor_tour( [ 'invitation' => $this->get_invitation() ] ) ] );
		$module = new Module( new Tours_Repository( fn() => true ), new Progress_Manager() );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertStringContainsString( '"shouldInvite":"1"', wp_scripts()->get_data( 'elementor-guided-tours', 'data' ) );
	}

	public function test_editor_ignores_admin_tour_with_progress(): void {
		// Arrange.
		$this->act_as_admin();
		$admin_tour = $this->get_tour();
		$admin_tour['id'] = 'admin-navigation';
		$this->set_remote_tours( [ $admin_tour, $this->get_remote_editor_tour() ] );
		$progress_manager = new Progress_Manager();
		$progress_manager->update( 'admin-navigation', 1, Progress_Manager::STATUS_IN_PROGRESS, 'dashboard' );
		$module = new Module( new Tours_Repository( fn() => true ), $progress_manager );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$data = wp_scripts()->get_data( 'elementor-guided-tours', 'data' );
		$this->assertStringContainsString( '"tour":{"id":"editor-experience"', $data );
	}

	public function test_editor_menu_tours_enqueue_runtime_when_suppressed(): void {
		// Arrange.
		$this->act_as_admin();
		$this->set_remote_tours( [ $this->get_remote_editor_tour() ] );
		$progress_manager = new Progress_Manager();
		$progress_manager->update( 'editor-experience', 1, Progress_Manager::STATUS_DISMISSED, 'widget-panel' );
		$module = new Module( new Tours_Repository( fn() => true ), $progress_manager );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$data = wp_scripts()->get_data( 'elementor-guided-tours', 'data' );
		$this->assertStringContainsString( '"menuTours":[{"id":"editor-experience"', $data );
		$this->assertStringContainsString( '"tour":[]', $data );
		$this->assertStringContainsString( '"shouldInvite":""', $data );
	}

	public function test_editor_tour_not_enqueued_when_experiments_inactive(): void {
		// Arrange.
		$this->act_as_admin();
		$this->set_remote_tours( [ $this->get_remote_editor_tour( [ 'required_experiments' => [ 'e_atomic_elements' ] ] ) ] );
		$module = new Module( new Tours_Repository( fn() => false ), new Progress_Manager() );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$this->assertFalse( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
	}

	public function test_editor_does_not_resume_in_progress_tour_on_load(): void {
		// Arrange.
		$this->act_as_admin();
		$this->set_remote_tours( [ $this->get_remote_editor_tour( [ 'invitation' => $this->get_invitation() ] ) ] );
		$progress_manager = new Progress_Manager();
		$progress_manager->update( 'editor-experience', 1, Progress_Manager::STATUS_IN_PROGRESS, 'widget-panel' );
		$module = new Module( new Tours_Repository( fn() => true ), $progress_manager );

		// Act.
		$module->enqueue_editor_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$data = wp_scripts()->get_data( 'elementor-guided-tours', 'data' );
		$this->assertStringContainsString( '"tour":[]', $data );
		$this->assertStringContainsString( '"progress":[]', $data );
		$this->assertStringContainsString( '"resumeStepId":""', $data );
		$this->assertStringContainsString( '"shouldInvite":""', $data );
		$this->assertStringContainsString( '"menuTours":[{"id":"editor-experience"', $data );
	}

	public function test_admin_ignores_editor_tour_progress(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'options-reading' );
		$this->set_remote_tours( [ $this->get_remote_editor_tour() ] );
		$progress_manager = new Progress_Manager();
		$progress_manager->update( 'editor-experience', 1, Progress_Manager::STATUS_IN_PROGRESS, 'widget-panel' );
		$module = new Module( new Tours_Repository( fn() => true ), $progress_manager );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertFalse( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
	}

	public function test_admin_prefers_admin_tour_over_editor_tour_progress(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'dashboard' );
		$this->set_remote_tours( [ $this->get_remote_editor_tour(), $this->get_tour() ] );
		$progress_manager = new Progress_Manager();
		$progress_manager->update( 'editor-experience', 1, Progress_Manager::STATUS_IN_PROGRESS, 'widget-panel' );
		$module = new Module( new Tours_Repository( fn() => true ), $progress_manager );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertStringContainsString( '"tour":{"id":"admin-navigation"', wp_scripts()->get_data( 'elementor-guided-tours', 'data' ) );
	}

	public function test_admin_secondary_bar_excludes_editor_tours(): void {
		// Arrange.
		$this->act_as_admin();
		$this->set_remote_tours( [ $this->get_remote_editor_tour(), $this->get_tour() ] );
		$module = new Module( new Tours_Repository( fn() => true ), new Progress_Manager() );

		// Act.
		$result = $module->get_secondary_bar_tours( [] );

		// Assert.
		$ids = array_column( $result['items'] ?? [], 'id' );
		$this->assertContains( 'admin-navigation', $ids );
		$this->assertNotContains( 'editor-experience', $ids );
	}

	private function get_remote_editor_tour( array $overrides = [] ): array {
		return array_merge( $this->get_editor_tour(), [ 'id' => 'editor-experience' ], $overrides );
	}

	private function set_remote_tours( array $tours ): void {
		$index = [ 'tours' => [] ];
		$this->responses = [];

		foreach ( $tours as $tour ) {
			$file = 'tours/' . $tour['id'] . '.json';
			$index['tours'][ $tour['id'] ] = [
				'file' => $file,
				'is_active' => true,
			];
			$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/' . $file ] = $tour;
		}

		$this->responses[ Tours_Repository::INDEX_URL ] = $index;
	}

	private function get_editor_tour(): array {
		return [
			'id' => 'editor-ui',
			'version' => 1,
			'is_active' => true,
			'screens' => [ Module::EDITOR_SCREEN_ID ],
			'roles' => [ 'administrator' ],
			'steps' => [
				[
					'id' => 'widget-panel',
					'screen' => Module::EDITOR_SCREEN_ID,
					'selector' => '#elementor-panel',
					'title' => 'Widget panel',
					'description' => 'Browse widgets.',
					'side' => 'right',
				],
			],
		];
	}

	private function get_tour(): array {
		return [
			'id' => 'admin-navigation',
			'version' => 1,
			'is_active' => true,
			'screens' => [ 'dashboard' ],
			'roles' => [ 'administrator' ],
			'steps' => [
				[
					'id' => 'dashboard',
					'screen' => 'dashboard',
					'selector' => '#menu-dashboard',
					'title' => 'Dashboard',
					'description' => 'Start here.',
					'side' => 'right',
				],
			],
		];
	}

	private function get_multi_screen_tour(): array {
		return [
			'id' => 'admin-navigation',
			'version' => 2,
			'is_active' => true,
			'screens' => [ 'dashboard', 'options-general' ],
			'roles' => [ 'administrator' ],
			'steps' => [
				[
					'id' => 'settings-menu',
					'screen' => 'dashboard',
					'selector' => '#menu-settings',
					'title' => 'Settings',
					'description' => 'Start here.',
					'side' => 'right',
					'next_url' => 'options-general.php',
				],
				[
					'id' => 'reading-tab',
					'screen' => 'options-general',
					'selector' => 'a[href="options-reading.php"]',
					'title' => 'Reading',
					'description' => 'Each settings area has its own tab.',
					'side' => 'right',
				],
			],
		];
	}

	public function test_enqueue_assets__enqueues_on_next_screen_after_navigation_step(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'options-general' );
		$tour = $this->get_multi_screen_tour();
		$repository = new Tours_Repository_Stub( $tour );
		$module = new Module( $repository, new Progress_Manager_Stub( [
			'status' => Progress_Manager::STATUS_IN_PROGRESS,
			'step_id' => 'settings-menu',
			'version' => 2,
		] ) );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
	}

	public function test_enqueue_assets__invites_when_tour_has_invitation_and_no_progress(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'dashboard' );
		$tour = $this->get_tour() + [ 'invitation' => $this->get_invitation() ];
		$module = new Module( new Tours_Repository_Stub( $tour ), new Progress_Manager_Stub() );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertStringContainsString( '"shouldInvite":"1"', wp_scripts()->get_data( 'elementor-guided-tours', 'data' ) );
	}

	public function test_enqueue_assets__does_not_invite_when_progress_exists(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'dashboard' );
		$tour = $this->get_tour() + [ 'invitation' => $this->get_invitation() ];
		$module = new Module( new Tours_Repository_Stub( $tour ), new Progress_Manager_Stub( [
			'status' => Progress_Manager::STATUS_IN_PROGRESS,
			'step_id' => 'dashboard',
			'version' => 1,
		] ) );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertStringNotContainsString( '"shouldInvite":"1"', wp_scripts()->get_data( 'elementor-guided-tours', 'data' ) );
	}

	private function get_invitation(): array {
		return [
			'selector' => '#menu-dashboard',
			'title' => 'New look',
			'description' => 'Take a quick tour.',
			'start_label' => 'Start tour',
			'dismiss_label' => 'Not now',
		];
	}

	public function test_enqueue_assets__enqueues_on_any_admin_screen_when_progress_exists(): void {
		// Arrange.
		$this->act_as_admin();
		set_current_screen( 'options-reading' );
		$repository = new Tours_Repository_Stub( $this->get_tour() );
		$module = new Module( $repository, new Progress_Manager_Stub( [
			'status' => Progress_Manager::STATUS_IN_PROGRESS,
			'step_id' => 'dashboard',
			'version' => 1,
		] ) );

		// Act.
		$module->enqueue_admin_assets();

		// Assert.
		$this->assertTrue( wp_script_is( 'elementor-guided-tours', 'enqueued' ) );
		$this->assertStringContainsString( '"resumeStepId":"dashboard"', wp_scripts()->get_data( 'elementor-guided-tours', 'data' ) );
	}
}

class Tours_Repository_Stub extends Tours_Repository {
	public int $calls = 0;
	private array $tour;

	public function __construct( array $tour ) {
		$this->tour = $tour;
	}

	public function get_menu_tours( array $roles, string $context ): array {
		return [];
	}

	public function get_eligible_tour( string $screen_id, array $roles, bool $is_entry_screen = false, ?callable $has_progress = null ): array {
		$this->calls++;

		return $this->tour;
	}
}

class Progress_Manager_Stub extends Progress_Manager {
	private array $progress;

	public function __construct( array $progress = [] ) {
		$this->progress = $progress;
	}

	public function get_progress( string $tour_id, int $version ): array {
		return $this->progress;
	}

	public function is_completed( string $tour_id, int $version ): bool {
		return Progress_Manager::STATUS_COMPLETED === ( $this->progress['status'] ?? null );
	}
}
