<?php

namespace Elementor\Modules\GuidedTours;

use Elementor\Includes\EditorAssetsAPI;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Tours_Repository {
	const INDEX_URL = EditorAssetsAPI::PRODUCTION_URL . '/tours/index.json';
	const INDEX_ASSETS_PATH = 'tours/index.json';
	const CACHE_KEY_PREFIX = 'elementor_guided_tours_';
	const CACHE_EXPIRATION = DAY_IN_SECONDS;
	const FAILED_FETCH_CACHE_EXPIRATION = 12 * HOUR_IN_SECONDS;

	const LAUNCH_MODE_AUTO = 'auto';
	const LAUNCH_MODE_MENU = 'menu';

	const CONTEXT_EDITOR = 'editor';
	const CONTEXT_ADMIN = 'admin';

	private const ALLOWED_SIDES = [ 'top', 'right', 'bottom', 'left' ];
	private const ALLOWED_LAUNCH_MODES = [ self::LAUNCH_MODE_AUTO, self::LAUNCH_MODE_MENU ];

	const ALLOWED_STEP_ACTIONS = [ 'open-atomic-elements', 'open-my-widgets', 'open-legacy-elements' ];
	const ALLOWED_CTA_ACTIONS = [ ...self::ALLOWED_STEP_ACTIONS, 'open-ai-panel' ];

	private $is_experiment_active;

	public function __construct( ?callable $is_experiment_active = null ) {
		$this->is_experiment_active = $is_experiment_active
			?? fn( string $name ) => (bool) Plugin::$instance->experiments->is_feature_active( $name );
	}

	public function get_eligible_tour( string $screen_id, array $roles, bool $is_entry_screen = false, ?callable $has_progress = null ): array {
		foreach ( $this->get_active_tours() as $tour ) {
			if ( $this->is_eligible( $tour, $screen_id, $roles, $is_entry_screen, $has_progress ) && $this->can_launch( $tour, $has_progress ) ) {
				return $tour;
			}
		}

		return [];
	}

	public function get_restartable_tours( array $roles ): array {
		return array_values( array_filter(
			$this->get_active_tours(),
			fn( array $tour ) => (bool) array_intersect( $roles, $tour['roles'] )
		) );
	}

	public function get_menu_tours( array $roles, string $context ): array {
		return array_values( array_filter(
			$this->get_restartable_tours( $roles ),
			fn( array $tour ) => in_array( self::LAUNCH_MODE_MENU, $tour['launch_modes'], true )
				&& $this->belongs_to_context( $tour, $context )
		) );
	}

	public function belongs_to_context( array $tour, string $context ): bool {
		if ( self::CONTEXT_EDITOR === $context ) {
			return in_array( Module::EDITOR_SCREEN_ID, $tour['screens'], true );
		}

		return self::CONTEXT_ADMIN === $context
			&& (bool) array_diff( $tour['screens'], [ Module::EDITOR_SCREEN_ID ] );
	}

	public function get_tour_by_id( string $tour_id, array $roles ): array {
		foreach ( $this->get_restartable_tours( $roles ) as $tour ) {
			if ( $tour['id'] === $tour_id ) {
				return $tour;
			}
		}

		return [];
	}

	private function get_active_tours(): array {
		$index = $this->load_assets_json( self::INDEX_ASSETS_PATH );

		if ( ! is_array( $index ) || empty( $index['tours'] ) || ! is_array( $index['tours'] ) ) {
			return [];
		}

		$tours = [];

		foreach ( $index['tours'] as $tour_id => $tour_reference ) {
			$tour = $this->get_tour( $tour_id, $tour_reference );

			if ( ! empty( $tour['version'] ) && $this->are_required_experiments_active( $tour ) ) {
				$tours[] = $tour;
			}
		}

		return $tours;
	}

	private function are_required_experiments_active( array $tour ): bool {
		foreach ( $tour['required_experiments'] as $experiment_name ) {
			if ( ! ( $this->is_experiment_active )( $experiment_name ) ) {
				return false;
			}
		}

		return true;
	}

	private function get_tour( $tour_id, $tour_reference ): array {
		if (
			! is_string( $tour_id ) ||
			! is_array( $tour_reference ) ||
			true !== ( $tour_reference['is_active'] ?? null ) ||
			! $this->is_valid_tour_path( $tour_reference['file'] ?? null )
		) {
			return [];
		}

		$tour = $this->load_assets_json( $tour_reference['file'] );

		if (
			! is_array( $tour ) ||
			true !== ( $tour['is_active'] ?? null ) ||
			( $tour['id'] ?? null ) !== $tour_id
		) {
			return [];
		}

		return $this->normalize_tour( $tour );
	}

	private function normalize_tour( array $tour ): array {
		if (
			empty( $tour['version'] ) ||
			! is_array( $tour['screens'] ?? null ) ||
			! is_array( $tour['roles'] ?? null ) ||
			! is_array( $tour['steps'] ?? null )
		) {
			return [];
		}

		$steps = [];

		foreach ( $tour['steps'] as $step ) {
			$normalized_step = $this->normalize_step( $step );

			if ( $normalized_step ) {
				$steps[] = $normalized_step;
			}
		}

		if ( empty( $steps ) ) {
			return [];
		}

		$normalized = [
			'id' => sanitize_key( $tour['id'] ),
			'version' => absint( $tour['version'] ),
			'is_active' => true,
			'screens' => array_values( array_filter( array_map( 'sanitize_key', $tour['screens'] ) ) ),
			'roles' => array_values( array_filter( array_map( 'sanitize_key', $tour['roles'] ) ) ),
			'steps' => $steps,
			'launch_modes' => $this->normalize_launch_modes( $tour['launch_modes'] ?? null ),
			'required_experiments' => is_array( $tour['required_experiments'] ?? null )
				? array_values( array_filter( array_map( 'sanitize_key', $tour['required_experiments'] ) ) )
				: [],
		];

		if ( ! empty( $tour['restart_label'] ) && is_string( $tour['restart_label'] ) ) {
			$normalized['restart_label'] = sanitize_text_field( $tour['restart_label'] );
		}

		$invitation = $this->normalize_invitation( $tour['invitation'] ?? null );

		if ( $invitation ) {
			$normalized['invitation'] = $invitation;
		}

		$completion = $this->normalize_completion( $tour['completion'] ?? null );

		if ( $completion ) {
			$normalized['completion'] = $completion;
		}

		return $normalized;
	}

	private function normalize_launch_modes( $launch_modes ): array {
		$modes = is_array( $launch_modes ) ? array_values( array_intersect( self::ALLOWED_LAUNCH_MODES, $launch_modes ) ) : [];

		return empty( $modes ) ? self::ALLOWED_LAUNCH_MODES : $modes;
	}

	private function normalize_invitation( $invitation ): array {
		if ( ! is_array( $invitation ) ) {
			return [];
		}

		$fields = [ 'selector', 'title', 'description', 'start_label', 'dismiss_label' ];

		foreach ( $fields as $field ) {
			if ( empty( $invitation[ $field ] ) || ! is_string( $invitation[ $field ] ) ) {
				return [];
			}
		}

		return array_map( 'sanitize_text_field', array_intersect_key( $invitation, array_flip( $fields ) ) );
	}

	private function normalize_completion( $completion ): array {
		if ( ! is_array( $completion ) ) {
			return [];
		}

		$fields = [ 'title', 'description', 'cta_label' ];

		foreach ( $fields as $field ) {
			if ( empty( $completion[ $field ] ) || ! is_string( $completion[ $field ] ) ) {
				return [];
			}
		}

		$normalized = array_map( 'sanitize_text_field', array_intersect_key( $completion, array_flip( $fields ) ) );
		$cta_target = $this->normalize_cta_target( $completion['cta_target'] ?? '' );

		if ( $cta_target ) {
			$normalized['cta_target'] = $cta_target;
		}

		$image = isset( $completion['image'] ) && is_string( $completion['image'] ) ? esc_url_raw( $completion['image'], [ 'https' ] ) : '';

		if ( $image ) {
			$normalized['image'] = $image;
		}

		return $normalized;
	}

	private function normalize_cta_target( $cta_target ): string {
		return in_array( $cta_target, self::ALLOWED_CTA_ACTIONS, true )
			? $cta_target
			: $this->normalize_admin_url( $cta_target );
	}

	private function normalize_step( $step ): array {
		if (
			! is_array( $step ) ||
			empty( $step['id'] ) ||
			empty( $step['screen'] ) ||
			empty( $step['selector'] ) ||
			empty( $step['title'] ) ||
			empty( $step['description'] ) ||
			! in_array( $step['side'] ?? '', self::ALLOWED_SIDES, true )
		) {
			return [];
		}

		$normalized = [
			'id' => sanitize_key( $step['id'] ),
			'screen' => sanitize_key( $step['screen'] ),
			'selector' => sanitize_text_field( $step['selector'] ),
			'title' => esc_html( sanitize_text_field( $step['title'] ) ),
			'description' => esc_html( sanitize_text_field( $step['description'] ) ),
			'side' => $step['side'],
		];

		if ( in_array( $step['action'] ?? null, self::ALLOWED_STEP_ACTIONS, true ) ) {
			$normalized['action'] = $step['action'];
		}

		foreach ( [ 'next_url', 'url' ] as $url_key ) {
			$admin_url = $this->normalize_admin_url( $step[ $url_key ] ?? '' );

			if ( $admin_url ) {
				$normalized[ $url_key ] = $admin_url;
			}
		}

		return $normalized;
	}

	private function normalize_admin_url( $admin_url ): string {
		if ( ! is_string( $admin_url ) || '' === $admin_url ) {
			return '';
		}

		$admin_url = sanitize_text_field( $admin_url );

		if ( ! preg_match( '/^[a-z0-9_\\-]+\\.php(\\?[a-z0-9_\\-]+=[a-z0-9_\\-]+(&[a-z0-9_\\-]+=[a-z0-9_\\-]+)*)?$/', $admin_url ) ) {
			return '';
		}

		return $admin_url;
	}

	private function is_eligible( array $tour, string $screen_id, array $roles, bool $is_entry_screen, ?callable $has_progress ): bool {
		$is_on_tour_screen = in_array( $screen_id, $tour['screens'] ?? [], true )
			|| ( $is_entry_screen && ! empty( $tour['invitation'] ) && $this->belongs_to_context( $tour, self::CONTEXT_ADMIN ) )
			|| ( null !== $has_progress && $has_progress( $tour ) );

		return ! empty( $tour['version'] )
			&& $is_on_tour_screen
			&& (bool) array_intersect( $roles, $tour['roles'] ?? [] );
	}

	private function can_launch( array $tour, ?callable $has_progress ): bool {
		if ( in_array( self::LAUNCH_MODE_AUTO, $tour['launch_modes'], true ) ) {
			return true;
		}

		return null !== $has_progress && $has_progress( $tour );
	}

	private function is_valid_tour_path( $path ): bool {
		return is_string( $path ) && 1 === preg_match( '/^tours\/[a-z0-9-]+\.json$/', $path );
	}

	private function load_assets_json( string $assets_path ): array {

		$cache_key = self::CACHE_KEY_PREFIX . md5( $assets_path );
		$cached = get_transient( $cache_key );

		if ( is_array( $cached ) ) {
			return $cached;
		}

		$url = EditorAssetsAPI::PRODUCTION_URL . '/' . ltrim( $assets_path, '/' );
		$data = EditorAssetsAPI::do_safe_get_request( $url );
		$data = is_array( $data ) ? $data : [];

		$failed_fetch_expiration = (int) apply_filters( 'elementor/guided_tours/failed_cache_ttl', self::FAILED_FETCH_CACHE_EXPIRATION );

		set_transient( $cache_key, $data, empty( $data ) ? $failed_fetch_expiration : self::CACHE_EXPIRATION );

		return $data;
	}
}
