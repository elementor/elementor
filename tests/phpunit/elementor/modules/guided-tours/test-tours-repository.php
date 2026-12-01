<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\GuidedTours;

use Elementor\Includes\EditorAssetsAPI;
use Elementor\Modules\GuidedTours\Tours_Repository;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Tours_Repository extends Elementor_Test_Base {
	private array $requests = [];
	private array $responses = [];

	public function setUp(): void {
		parent::setUp();

		$this->responses = [
			Tours_Repository::INDEX_URL => [
				'tours' => [
					'admin-navigation' => [
						'file' => 'tours/admin-navigation.json',
						'is_active' => true,
					],
				],
			],
			EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' => $this->get_tour(),
		];

		add_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10, 3 );
	}

	public function tearDown(): void {
		remove_filter( 'pre_http_request', [ $this, 'mock_http_request' ], 10 );

		parent::tearDown();
	}

	public function mock_http_request( $preempt, $args, $url ) {
		$this->requests[] = $url;

		if ( ! isset( $this->responses[ $url ] ) ) {
			return new \WP_Error( 'not_found', 'No response configured.' );
		}

		return [
			'body' => wp_json_encode( $this->responses[ $url ] ),
			'response' => [ 'code' => \WP_Http::OK ],
		];
	}

	public function test_get_eligible_tour__caches_cdn_responses(): void {
		// Arrange
		$repository = new Tours_Repository();

		// Act
		$first_result = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );
		$second_result = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( 'admin-navigation', $first_result['id'] );
		$this->assertSame( $first_result, $second_result );
		$this->assertCount( 2, $this->requests );
	}

	public function test_get_eligible_tour__returns_empty_when_index_is_inactive(): void {
		// Arrange
		$this->responses[ Tours_Repository::INDEX_URL ]['tours']['admin-navigation']['is_active'] = false;

		// Act
		$result = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( [], $result );
		$this->assertCount( 1, $this->requests );
	}

	public function test_get_eligible_tour__does_not_treat_string_false_as_active(): void {
		// Arrange
		$this->responses[ Tours_Repository::INDEX_URL ]['tours']['admin-navigation']['is_active'] = 'false';

		// Act
		$result = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( [], $result );
	}

	public function test_get_eligible_tour__returns_empty_when_flow_is_inactive(): void {
		// Arrange
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ]['is_active'] = false;

		// Act
		$result = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( [], $result );
	}

	/**
	 * @dataProvider ineligible_context_provider
	 */
	public function test_get_eligible_tour__returns_empty_for_ineligible_context( string $screen, array $roles ): void {
		// Arrange
		$repository = new Tours_Repository();

		// Act
		$result = $repository->get_eligible_tour( $screen, $roles );

		// Assert
		$this->assertSame( [], $result );
	}

	public function ineligible_context_provider(): array {
		return [
			'wrong screen' => [ 'plugins', [ 'administrator' ] ],
			'wrong role' => [ 'dashboard', [ 'editor' ] ],
		];
	}

	/**
	 * @dataProvider provide_next_urls
	 */
	public function test_get_eligible_tour__normalizes_next_url( string $next_url, ?string $expected ): void {
		// Arrange
		$tour = $this->get_tour();
		$tour['steps'][0]['next_url'] = $next_url;
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $tour;

		// Act
		$result = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( $expected, $result['steps'][0]['next_url'] ?? null );
	}

	public function provide_next_urls(): array {
		return [
			'admin script' => [ 'options-general.php', 'options-general.php' ],
			'admin script with query' => [ 'admin.php?page=elementor-templates', 'admin.php?page=elementor-templates' ],
			'parent directory' => [ '..', null ],
			'current directory' => [ '.', null ],
			'absolute url' => [ 'https://example.com/wp-admin/index.php', null ],
		];
	}

	public function test_get_eligible_tour__keeps_valid_step_url_and_drops_invalid_one(): void {
		// Arrange
		$tour = $this->get_tour();
		$tour['steps'][] = array_merge( $tour['steps'][0], [ 'id' => 'second', 'url' => 'admin.php?page=elementor-home' ] );
		$tour['steps'][] = array_merge( $tour['steps'][0], [ 'id' => 'third', 'url' => '..' ] );
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $tour;

		// Act
		$steps = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] )['steps'];

		// Assert
		$this->assertArrayNotHasKey( 'url', $steps[0] );
		$this->assertSame( 'admin.php?page=elementor-home', $steps[1]['url'] );
		$this->assertArrayNotHasKey( 'url', $steps[2] );
	}

	public function test_get_eligible_tour__caches_failed_fetch(): void {
		// Arrange
		$this->responses = [];
		$repository = new Tours_Repository();

		// Act
		$repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );
		$repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertCount( 1, $this->requests );
	}

	public function test_launch_modes__menu_only_tour_is_not_auto_launched_without_progress(): void {
		// Arrange
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ]['launch_modes'] = [ Tours_Repository::LAUNCH_MODE_MENU ];
		$repository = new Tours_Repository();

		// Act
		$without_progress = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ], false, fn() => false );
		$with_progress = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ], false, fn() => true );

		// Assert
		$this->assertSame( [], $without_progress );
		$this->assertSame( 'admin-navigation', $with_progress['id'] );
		$this->assertCount( 1, $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_ADMIN ) );
	}

	public function test_launch_modes__auto_only_tour_is_not_listed_in_menu(): void {
		// Arrange
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ]['launch_modes'] = [ Tours_Repository::LAUNCH_MODE_AUTO ];
		$repository = new Tours_Repository();

		// Act
		$auto_tour = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );
		$menu_tours = $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_ADMIN );

		// Assert
		$this->assertSame( 'admin-navigation', $auto_tour['id'] );
		$this->assertSame( [], $menu_tours );
	}

	public function test_launch_modes__defaults_to_auto_and_menu(): void {
		// Arrange
		$repository = new Tours_Repository();

		// Act
		$tour = $repository->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( [ Tours_Repository::LAUNCH_MODE_AUTO, Tours_Repository::LAUNCH_MODE_MENU ], $tour['launch_modes'] );
	}

	public function test_get_eligible_tour__is_eligible_on_any_screen_when_progress_exists(): void {
		// Arrange
		$repository = new Tours_Repository();

		// Act
		$without_progress = $repository->get_eligible_tour( 'plugins', [ 'administrator' ], false, fn() => false );
		$with_progress = $repository->get_eligible_tour( 'plugins', [ 'administrator' ], false, fn() => true );

		// Assert
		$this->assertSame( [], $without_progress );
		$this->assertSame( 'admin-navigation', $with_progress['id'] );
	}

	public function test_tour_with_inactive_required_experiment_is_not_eligible(): void {
		// Arrange
		$this->set_editor_tour( [ 'required_experiments' => [ 'e_editor_sidebar' ] ] );
		$repository = new Tours_Repository( fn( $name ) => 'e_editor_sidebar' !== $name );

		// Act
		$result = $repository->get_eligible_tour( 'elementor-editor', [ 'administrator' ] );

		// Assert
		$this->assertSame( [], $result );
	}

	public function test_tour_with_active_required_experiments_is_eligible(): void {
		// Arrange
		$this->set_editor_tour( [ 'required_experiments' => [ 'e_editor_sidebar' ] ] );
		$repository = new Tours_Repository( fn() => true );

		// Act
		$result = $repository->get_eligible_tour( 'elementor-editor', [ 'administrator' ] );

		// Assert
		$this->assertSame( 'admin-navigation', $result['id'] );
		$this->assertSame( [ 'e_editor_sidebar' ], $result['required_experiments'] );
	}

	public function test_required_experiments_defaults_to_empty_array(): void {
		// Act
		$result = ( new Tours_Repository( fn() => false ) )->get_eligible_tour( 'dashboard', [ 'administrator' ] );

		// Assert
		$this->assertSame( [], $result['required_experiments'] );
	}

	public function test_step_action_is_kept_when_whitelisted_and_dropped_otherwise(): void {
		// Arrange
		$tour = $this->get_tour();
		$tour['steps'] = [
			array_merge( $tour['steps'][0], [ 'id' => 'first', 'action' => 'open-my-widgets' ] ),
			array_merge( $tour['steps'][0], [ 'id' => 'second', 'action' => 'click:#publish' ] ),
			array_merge( $tour['steps'][0], [ 'id' => 'third', 'action' => 123 ] ),
		];
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $tour;

		// Act
		$steps = ( new Tours_Repository() )->get_eligible_tour( 'dashboard', [ 'administrator' ] )['steps'];

		// Assert
		$this->assertCount( 3, $steps );
		$this->assertSame( 'open-my-widgets', $steps[0]['action'] );
		$this->assertArrayNotHasKey( 'action', $steps[1] );
		$this->assertArrayNotHasKey( 'action', $steps[2] );
	}

	public function test_get_menu_tours_filters_by_context(): void {
		// Arrange
		$this->responses[ Tours_Repository::INDEX_URL ]['tours']['editor-tour'] = [
			'file' => 'tours/editor-tour.json',
			'is_active' => true,
		];
		$admin_tour = $this->get_tour();
		$admin_tour['screens'] = [ 'toplevel_page_elementor-home' ];
		$admin_tour['launch_modes'] = [ Tours_Repository::LAUNCH_MODE_MENU ];
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $admin_tour;
		$editor_tour = $this->get_tour();
		$editor_tour['id'] = 'editor-tour';
		$editor_tour['screens'] = [ 'elementor-editor' ];
		$editor_tour['launch_modes'] = [ Tours_Repository::LAUNCH_MODE_MENU ];
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/editor-tour.json' ] = $editor_tour;
		$repository = new Tours_Repository( fn() => true );

		// Act
		$editor_menu = $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_EDITOR );
		$admin_menu = $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_ADMIN );

		// Assert
		$this->assertSame( [ 'editor-tour' ], array_column( $editor_menu, 'id' ) );
		$this->assertSame( [ 'admin-navigation' ], array_column( $admin_menu, 'id' ) );
	}

	public function test_get_menu_tours_lists_tour_with_both_admin_and_editor_screens_in_both_contexts(): void {
		// Arrange
		$tour = $this->get_tour();
		$tour['screens'] = [ 'toplevel_page_elementor-home', 'elementor-editor' ];
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $tour;
		$repository = new Tours_Repository( fn() => true );

		// Act
		$editor_menu = $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_EDITOR );
		$admin_menu = $repository->get_menu_tours( [ 'administrator' ], Tours_Repository::CONTEXT_ADMIN );

		// Assert
		$this->assertSame( [ 'admin-navigation' ], array_column( $editor_menu, 'id' ) );
		$this->assertSame( [ 'admin-navigation' ], array_column( $admin_menu, 'id' ) );
	}

	public function test_editor_tour_invitation_is_not_eligible_on_admin_entry_screen(): void {
		// Arrange
		$this->set_editor_tour( [
			'invitation' => [
				'selector' => '#elementor-panel',
				'title' => 'Explore the Editor',
				'description' => 'Take a quick tour.',
				'start_label' => 'Start tour',
				'dismiss_label' => 'Not now',
			],
		] );
		$repository = new Tours_Repository( fn() => true );

		// Act
		$result = $repository->get_eligible_tour( 'toplevel_page_elementor-home', [ 'administrator' ], true, fn() => false );

		// Assert
		$this->assertSame( [], $result );
	}

	private function set_editor_tour( array $overrides ): void {
		$tour = array_merge( $this->get_tour(), [ 'screens' => [ 'elementor-editor' ] ], $overrides );
		$this->responses[ EditorAssetsAPI::PRODUCTION_URL . '/tours/admin-navigation.json' ] = $tour;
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
}
