<?php

namespace Elementor\Modules\GuidedTours;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Modules\EditorOne\Classes\Menu_Data_Provider;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Module extends BaseModule {
	const AJAX_ACTION = 'elementor_guided_tours_update_progress';
	const RESTART_AJAX_ACTION = 'elementor_guided_tours_restart';
	const SAVE_AJAX_ACTION = 'elementor_guided_tours_save';
	const DELETE_AJAX_ACTION = 'elementor_guided_tours_delete';
	const NONCE_ACTION = 'elementor-guided-tours-progress';
	const EDITOR_SCREEN_ID = 'elementor-editor';

	private const DRIVER_ASSET_VERSION = '1.10.2';
	private const DRIVER_SCRIPT_HANDLE = 'elementor-guided-tours-driver';
	private const SCRIPT_HANDLE = 'elementor-guided-tours';
	private const THEME_TOKENS_HANDLE = 'e-theme-ui-light';
	private const EDITOR_PACKAGES = [ 'editor-guided-tours' ];

	private Progress_Manager $progress_manager;
	private Tours_Repository $tours_repository;
	private Saved_Tours $saved_tours;

	public function __construct(
		?Tours_Repository $tours_repository = null,
		?Progress_Manager $progress_manager = null,
		?Saved_Tours $saved_tours = null
	) {
		parent::__construct();

		$this->tours_repository = $tours_repository ?? new Tours_Repository();
		$this->progress_manager = $progress_manager ?? new Progress_Manager();
		$this->saved_tours = $saved_tours ?? new Saved_Tours();

		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue_admin_assets' ] );
		add_action( 'elementor/editor/after_enqueue_scripts', [ $this, 'enqueue_editor_assets' ] );
		add_action( 'wp_ajax_' . self::AJAX_ACTION, [ $this, 'update_progress' ] );
		add_action( 'wp_ajax_' . self::RESTART_AJAX_ACTION, [ $this, 'restart_tour' ] );
		add_action( 'wp_ajax_' . self::SAVE_AJAX_ACTION, [ $this, 'save_tour' ] );
		add_action( 'wp_ajax_' . self::DELETE_AJAX_ACTION, [ $this, 'delete_tour' ] );
		add_filter( 'elementor/editor-one/secondary-bar/guided_tours', [ $this, 'get_secondary_bar_tours' ] );
		add_filter( 'elementor/editor/v2/packages', [ $this, 'add_editor_packages' ] );
	}

	/**
	 * The editor package exposes the generated-tour MCP tools (screen labels, start a tour) to the AI assistant.
	 *
	 * @param array $packages
	 * @return array
	 */
	public function add_editor_packages( $packages ): array {
		if ( ! $this->can_current_user_view_tours() ) {
			return (array) $packages;
		}

		return array_merge( (array) $packages, self::EDITOR_PACKAGES );
	}

	public function get_name(): string {
		return 'guided-tours';
	}

	public function enqueue_admin_assets(): void {
		if ( ! $this->can_current_user_view_tours() ) {
			return;
		}

		$current_screen = get_current_screen();

		if ( ! $current_screen ) {
			return;
		}

		$this->maybe_enqueue_tour_assets( $current_screen->id );
	}

	public function enqueue_editor_assets(): void {
		if ( ! $this->can_current_user_view_tours() ) {
			return;
		}

		$this->maybe_enqueue_tour_assets( self::EDITOR_SCREEN_ID, 'editor' );
	}

	private function maybe_enqueue_theme_tokens( string $context ): void {
		if ( 'admin' !== $context ) {
			return;
		}

		wp_enqueue_style(
			self::THEME_TOKENS_HANDLE,
			$this->get_css_assets_url( 'theme-light' ),
			[],
			ELEMENTOR_VERSION
		);
	}

	private function maybe_enqueue_tour_assets( string $screen_id, string $context = 'admin' ): void {
		$is_admin = 'admin' === $context;
		$tour = $this->tours_repository->get_eligible_tour(
			$screen_id,
			wp_get_current_user()->roles,
			$is_admin && $this->is_elementor_admin_page(),
			$is_admin
				? fn( array $candidate ) => $this->tours_repository->belongs_to_context( $candidate, Tours_Repository::CONTEXT_ADMIN )
					&& ! empty( $this->progress_manager->get_progress( $candidate['id'], $candidate['version'] ) )
				: null
		);
		$menu_tours = $is_admin ? [] : $this->get_editor_menu_tours();
		$progress = [];
		$should_invite = false;
		$resume_step = [];

		if ( ! empty( $tour ) ) {
			$progress = $this->progress_manager->get_progress( $tour['id'], $tour['version'] );
			$is_suppressed = $this->progress_manager->should_suppress_tour( $tour['id'], $tour['version'] );
			$should_invite = empty( $progress ) && ! empty( $tour['invitation'] );
			$resume_step = $should_invite ? [] : $this->get_resume_step( $tour['steps'] ?? [], $progress, $screen_id, $context );
			// The editor never resumes on load; a tour with any progress is reachable only from the menu.
			$is_editor_with_progress = ! $is_admin && ! empty( $progress );

			if ( ! $should_invite && ( $is_suppressed || $is_editor_with_progress || empty( $resume_step ) ) ) {
				$tour = [];
				$progress = [];
				$resume_step = [];
			}
		}

		// The editor always loads the runner: generated tours are started from the MCP tools, not from the index.
		if ( empty( $tour ) && empty( $menu_tours ) && $is_admin ) {
			return;
		}

		wp_enqueue_style(
			self::DRIVER_SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . 'lib/driver/driver.css',
			[],
			self::DRIVER_ASSET_VERSION
		);
		$this->maybe_enqueue_theme_tokens( $context );

		wp_enqueue_style(
			self::SCRIPT_HANDLE,
			$this->get_css_assets_url( 'modules/guided-tours/guided-tours' ),
			[ self::DRIVER_SCRIPT_HANDLE ],
			ELEMENTOR_VERSION
		);
		wp_enqueue_script(
			self::DRIVER_SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . 'lib/driver/driver.js',
			[],
			self::DRIVER_ASSET_VERSION,
			true
		);
		wp_enqueue_script(
			self::SCRIPT_HANDLE,
			$this->get_js_assets_url( 'guided-tours' ),
			[ self::DRIVER_SCRIPT_HANDLE ],
			ELEMENTOR_VERSION,
			true
		);

		wp_localize_script( self::SCRIPT_HANDLE, 'elementorGuidedToursConfig', [
			'adminUrl' => admin_url(),
			'context' => $context,
			'i18n' => [
				'done' => esc_html__( 'Done', 'elementor' ),
				'next' => esc_html__( 'Next', 'elementor' ),
				'previous' => esc_html__( 'Previous', 'elementor' ),
				'close' => esc_html__( 'Close', 'elementor' ),
				'startTour' => esc_html__( 'Start tour', 'elementor' ),
				'dismiss' => esc_html__( 'Dismiss', 'elementor' ),
				'tourReady' => esc_html__( 'Your tour is ready. Start it when you are ready.', 'elementor' ),
				/* translators: %s: The label of the editor control a tour step points at. */
				'missingTarget' => esc_html__( 'Could not find "%s" on this screen.', 'elementor' ),
				'preparingTour' => esc_html__( 'Preparing your tour…', 'elementor' ),
				'preparingLooking' => esc_html__( 'Looking around the editor…', 'elementor' ),
				'preparingChecking' => esc_html__( 'Checking each step…', 'elementor' ),
				'preparingAlmost' => esc_html__( 'Almost there…', 'elementor' ),
				/* translators: 1: Current step number, 2: Total steps in the tour. */
				'progress' => esc_html__( '%1$s of %2$s', 'elementor' ),
			],
			'tour' => $tour,
			'screenId' => $screen_id,
			'progress' => $progress,
			'resumeStepId' => $resume_step['id'] ?? '',
			'shouldInvite' => $should_invite,
			'menuTours' => $menu_tours,
			'savedTours' => $is_admin ? [] : $this->saved_tours->all(),
			'ajax' => [
				'url' => admin_url( 'admin-ajax.php' ),
				'action' => self::AJAX_ACTION,
				'restartAction' => self::RESTART_AJAX_ACTION,
				'saveAction' => self::SAVE_AJAX_ACTION,
				'deleteAction' => self::DELETE_AJAX_ACTION,
				'nonce' => wp_create_nonce( self::NONCE_ACTION ),
			],
		] );
	}

	private function get_editor_menu_tours(): array {
		return array_map(
			fn( array $tour ) => [
				'id' => $tour['id'],
				'label' => $tour['restart_label'] ?? esc_html__( 'Take a tour', 'elementor' ),
				'tour' => $tour,
			],
			$this->tours_repository->get_menu_tours( wp_get_current_user()->roles, Tours_Repository::CONTEXT_EDITOR )
		);
	}

	private function is_elementor_admin_page(): bool {
		return class_exists( Menu_Data_Provider::class ) && Menu_Data_Provider::instance()->is_editor_one_admin_page();
	}

	public function get_secondary_bar_tours( $secondary_bar_tours ): array {
		if ( ! $this->can_current_user_view_tours() ) {
			return (array) $secondary_bar_tours;
		}

		$tours = $this->tours_repository->get_menu_tours( wp_get_current_user()->roles, Tours_Repository::CONTEXT_ADMIN );

		if ( empty( $tours ) ) {
			return (array) $secondary_bar_tours;
		}

		return [
			'ajax' => [
				'url' => admin_url( 'admin-ajax.php' ),
				'action' => self::RESTART_AJAX_ACTION,
				'nonce' => wp_create_nonce( self::NONCE_ACTION ),
			],
			'items' => array_map(
				fn( array $tour ) => [
					'id' => $tour['id'],
					'label' => $tour['restart_label'] ?? esc_html__( 'Take a tour', 'elementor' ),
				],
				$tours
			),
		];
	}

	public function restart_tour(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! $this->can_current_user_view_tours() ) {
			wp_send_json_error( null, \WP_Http::FORBIDDEN );
		}

		$tour_id = sanitize_key( wp_unslash( $_POST['tourId'] ?? '' ) );
		$tour = $this->tours_repository->get_tour_by_id( $tour_id, wp_get_current_user()->roles );

		if ( empty( $tour ) ) {
			wp_send_json_error( null, \WP_Http::NOT_FOUND );
		}

		$first_step = $tour['steps'][0];

		if ( ! $this->progress_manager->restart( $tour['id'], $tour['version'], $first_step['id'] ) ) {
			wp_send_json_error( null, \WP_Http::INTERNAL_SERVER_ERROR );
		}

		wp_send_json_success( [
			'url' => admin_url( $first_step['url'] ?? '' ),
		] );
	}

	public function save_tour(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! $this->can_current_user_view_tours() ) {
			wp_send_json_error( null, \WP_Http::FORBIDDEN );
		}

		// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- JSON; Saved_Tours::save() sanitizes every field.
		$raw = wp_unslash( $_POST['tour'] ?? '' );
		$tour = is_string( $raw ) ? json_decode( $raw, true ) : null;

		if ( ! is_array( $tour ) ) {
			wp_send_json_error( null, \WP_Http::BAD_REQUEST );
		}

		$saved = $this->saved_tours->save( $tour );

		if ( empty( $saved ) ) {
			wp_send_json_error( null, \WP_Http::BAD_REQUEST );
		}

		wp_send_json_success( [ 'tour' => $saved ] );
	}

	public function delete_tour(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! $this->can_current_user_view_tours() ) {
			wp_send_json_error( null, \WP_Http::FORBIDDEN );
		}

		$tour_id = sanitize_key( wp_unslash( $_POST['tourId'] ?? '' ) );

		if ( ! $tour_id || ! $this->saved_tours->delete( $tour_id ) ) {
			wp_send_json_error( null, \WP_Http::NOT_FOUND );
		}

		wp_send_json_success();
	}

	private function get_resume_step( array $steps, array $progress, string $screen_id, string $context ): array {
		if ( empty( $steps ) || '' === $screen_id ) {
			return [];
		}

		if ( empty( $progress['step_id'] ) ) {
			$first_step = $steps[0];

			return ( $first_step['screen'] ?? '' ) === $screen_id ? $first_step : [];
		}

		foreach ( $steps as $step ) {
			if ( ( $step['id'] ?? '' ) !== $progress['step_id'] ) {
				continue;
			}

			return 'admin' === $context || ( $step['screen'] ?? '' ) === $screen_id ? $step : [];
		}

		return [];
	}

	public function update_progress(): void {
		check_ajax_referer( self::NONCE_ACTION, 'nonce' );

		if ( ! $this->can_current_user_view_tours() ) {
			wp_send_json_error( null, \WP_Http::FORBIDDEN );
		}

		$tour_id = sanitize_key( wp_unslash( $_POST['tourId'] ?? '' ) );
		$version = absint( wp_unslash( $_POST['version'] ?? 0 ) );
		$status = sanitize_key( wp_unslash( $_POST['status'] ?? '' ) );
		$step_id = sanitize_key( wp_unslash( $_POST['stepId'] ?? '' ) );

		if ( ! $tour_id || ! $version || ! $step_id ) {
			wp_send_json_error( null, \WP_Http::BAD_REQUEST );
		}

		if ( ! $this->progress_manager->update( $tour_id, $version, $status, $step_id ) ) {
			wp_send_json_error( null, \WP_Http::BAD_REQUEST );
		}

		wp_send_json_success();
	}

	private function can_current_user_view_tours(): bool {
		return current_user_can( 'manage_options' );
	}
}
