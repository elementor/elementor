<?php
namespace Elementor\Modules\Ai;

use Elementor\Controls_Manager;
use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Common\Modules\Connect\Module as ConnectModule;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Core\Utils\Hints;
use Elementor\Element_Base;
use Elementor\Modules\Ai\Connect\Ai;
use Elementor\Plugin;
use Elementor\User;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {
	const AI_IN_PANELS_EXPERIMENT_NAME = 'e_angie_in_panels';

	const AI_PACKAGE = 'editor-angie';

	const AI_FLOATING_PANELS_PACKAGE = 'editor-floating-panels';

	const AI_PANEL_PACKAGE = 'editor-angie-panel';

	const AI_CONSENT_PACKAGE = 'ai-consent';

	const AI_ENTRY_POINTS_PACKAGE = 'editor-angie-entry-points';

	const AI_SITE_CONSENT_OPTION = 'angie_external_scripts_consent';

	const AI_USER_DISABLED_META_KEY = 'elementor_ai_disabled';

	const AI_ASSISTANT_SITE_OPTION = 'elementor_ai_assistant';

	const AI_ASSISTANT_ENABLED = '1';

	const AI_ASSISTANT_DISABLED = '0';

	const AI_USER_CONSENT_META_KEY = 'elementor_ai_consent';

	const AI_USER_CONSENT_REVOKED_META_KEY = 'elementor_ai_consent_revoked';

	const AI_USER_CONSENT_VERSION = 1;
	const LEGACY_AI_USER_CONSENT_VERSION = 1;

	const ABILITIES_READER_SCRIPT_HANDLE = 'e-abilities-reader';

	const DEV_TOOLS_ENV_OPTION = 'elementor-dev-tools-env';

	const DEV_TOOLS_STG_ENV = 'stg.elementor.red';

	const ANGIE_STG_IFRAME_ORIGIN = 'https://angie.stg.ai.elementor.red';

	public function get_name() {
		return 'ai';
	}

	public function __construct() {
		parent::__construct();

		if ( is_admin() ) {
			( new Preferences() )->register();
			add_action( 'elementor/import-export/import-kit/runner/after-run', [ $this, 'handle_kit_install' ] );
			add_action( 'admin_enqueue_scripts', [ $this, 'enqueue_abilities_reader' ] );
		}

		$this->register_ai_in_panels_experiment();
		add_filter( 'elementor/editor/v2/packages', fn( $packages ) => $this->add_ai_packages( $packages ) );
		add_action( 'elementor/editor/v2/scripts/enqueue', [ $this, 'print_ai_config' ] );
		add_action( 'rest_api_init', fn() => $this->register_consent_route() );

		if ( ! $this->is_ai_enabled() ) {
			return;
		}

		add_action( 'elementor/connect/apps/register', function ( ConnectModule $connect_module ) {
			$connect_module->register_app( 'ai', Ai::get_class_name() );
		} );

		add_action( 'rest_api_init', fn() => ( new Angie_Session_Token() )->register_route() );

		add_action( 'elementor/editor/v2/scripts/enqueue', function() {
			Utils::print_js_config(
				'elementor-editor',
				'ElementorAiConfig',
				$this->get_ai_config()
			);
		} );

		add_filter( 'elementor/document/save/data', [ $this, 'remove_temporary_containers' ] );

		// Styles for Angie V3 entry-point buttons (`.e-ai-button`, `.e-ai-layout-button`).
		add_action( 'elementor/editor/after_enqueue_styles', function() {
			wp_enqueue_style(
				'elementor-ai-editor',
				$this->get_css_assets_url( 'modules/ai/editor' ),
				[],
				ELEMENTOR_VERSION
			);
		} );

		add_action( 'elementor/preview/enqueue_styles', function() {
			wp_enqueue_style(
				'elementor-ai-layout-preview',
				$this->get_css_assets_url( 'modules/ai/layout-preview' ),
				[],
				ELEMENTOR_VERSION
			);
		} );

		// ED-26128: keep Animate with AI / hover AI control hosts so Angie entry points can attach.
		add_action( 'elementor/element/common/section_effects/after_section_start', [ $this, 'register_ai_motion_effect_control' ], 10, 1 );
		add_action( 'elementor/element/container/section_effects/after_section_start', [ $this, 'register_ai_motion_effect_control' ], 10, 1 );
		add_action( 'elementor/element/common/_section_transform/after_section_end', [ $this, 'register_ai_hover_effect_control' ], 10, 1 );
		add_action( 'elementor/element/container/_section_transform/after_section_end', [ $this, 'register_ai_hover_effect_control' ], 10, 1 );
	}

	public function enqueue_abilities_reader(): void {
		if ( ! $this->should_enqueue_abilities_reader() ) {
			return;
		}

		wp_enqueue_script(
			self::ABILITIES_READER_SCRIPT_HANDLE,
			$this->get_js_assets_url( 'abilities-reader' ),
			[ 'wp-api-fetch' ],
			ELEMENTOR_VERSION,
			true
		);
	}

	private function should_enqueue_abilities_reader(): bool {
		if ( ! $this->is_ai_enabled() || ! self::is_ai_assistant_enabled() ) {
			return false;
		}

		if ( ! current_user_can( 'edit_posts' ) ) {
			return false;
		}

		return ! Hints::is_plugin_active( 'angie' );
	}

	public function is_ai_enabled() {
		if ( ! Plugin::$instance->experiments->is_feature_active( 'container' ) ) {
			return false;
		}

		return Preferences::is_ai_enabled( get_current_user_id() );
	}

	public static function get_ai_in_panels_experimental_data(): array {
		return [
			'name' => self::AI_IN_PANELS_EXPERIMENT_NAME,
			'title' => esc_html__( 'AI in editor panels', 'elementor' ),
			'description' => esc_html__( 'AI in the Editor: load AI from Elementor Core in a docked panel, with AI entry points across the Editor.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_ACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_STABLE,
		];
	}

	public static function is_ai_in_panels_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( self::AI_IN_PANELS_EXPERIMENT_NAME );
	}

	public static function is_ai_assistant_enabled(): bool {
		if ( ! self::is_ai_in_panels_active() || self::is_current_user_ai_disabled() || self::is_ai_blocked_by_site() ) {
			return false;
		}

		if ( Hints::is_plugin_active( 'angie' ) ) {
			return true;
		}

		return self::has_site_consent() && self::has_valid_user_ai_consent();
	}

	public static function has_site_consent(): bool {
		return 'yes' === get_option( self::AI_SITE_CONSENT_OPTION );
	}

	public static function has_valid_user_ai_consent(): bool {
		$user_id = get_current_user_id();

		if ( ! $user_id ) {
			return false;
		}

		$consent = get_user_meta( $user_id, self::AI_USER_CONSENT_META_KEY, true );

		if ( is_array( $consent ) && isset( $consent['version'] ) ) {
			return (int) $consent['version'] >= self::AI_USER_CONSENT_VERSION;
		}

		return self::has_legacy_user_ai_consent( $user_id )
			&& self::LEGACY_AI_USER_CONSENT_VERSION >= self::AI_USER_CONSENT_VERSION;
	}

	private static function has_legacy_user_ai_consent( int $user_id ): bool {
		if ( get_user_meta( $user_id, self::AI_USER_CONSENT_REVOKED_META_KEY, true ) ) {
			return false;
		}

		$introduction_meta = get_user_meta( $user_id, User::INTRODUCTION_KEY, true );

		return ! empty( $introduction_meta['ai_get_started'] );
	}

	private static function record_user_ai_consent( int $user_id, int $version = self::AI_USER_CONSENT_VERSION ): void {
		update_user_meta( $user_id, self::AI_USER_CONSENT_META_KEY, [
			'version' => $version,
			'timestamp' => time(),
		] );
		delete_user_meta( $user_id, self::AI_USER_CONSENT_REVOKED_META_KEY );
	}

	private static function migrate_legacy_user_ai_consent(): void {
		$user_id = get_current_user_id();

		if ( ! $user_id || metadata_exists( 'user', $user_id, self::AI_USER_CONSENT_META_KEY ) ) {
			return;
		}

		if ( self::has_legacy_user_ai_consent( $user_id ) ) {
			self::record_user_ai_consent( $user_id, self::LEGACY_AI_USER_CONSENT_VERSION );
		}
	}

	public static function is_current_user_ai_disabled(): bool {
		$user_id = get_current_user_id();

		if ( ! $user_id ) {
			return false;
		}

		if ( ! Preferences::is_ai_enabled( $user_id ) ) {
			return true;
		}

		return (bool) get_user_meta( $user_id, self::AI_USER_DISABLED_META_KEY, true );
	}

	public static function is_ai_blocked_by_site(): bool {
		return self::AI_ASSISTANT_DISABLED === get_option( self::AI_ASSISTANT_SITE_OPTION, self::AI_ASSISTANT_ENABLED );
	}

	public static function is_dev_tools_stg_env(): bool {
		return self::DEV_TOOLS_STG_ENV === get_option( self::DEV_TOOLS_ENV_OPTION );
	}

	public static function get_angie_iframe_origin(): ?string {
		if ( self::is_dev_tools_stg_env() ) {
			return self::ANGIE_STG_IFRAME_ORIGIN;
		}

		return null;
	}

	public function print_ai_config(): void {
		if ( ! self::is_ai_in_panels_active() ) {
			return;
		}

		self::migrate_legacy_user_ai_consent();

		$angie_connect_config = $this->get_angie_connect_config( 'editor' );

		Utils::print_js_config( 'elementor-v2-editor-angie', 'elementorEditorAngie', [
			'isAngiePluginActive' => Hints::is_plugin_active( 'angie' ),
			'showEntryPoints' => $this->is_ai_enabled() && ! self::is_ai_blocked_by_site() && ! self::is_current_user_ai_disabled(),
			'isExperimentActive' => true,
			'hasConsent' => self::has_site_consent() && self::has_valid_user_ai_consent(),
			'hasSiteConsent' => self::has_site_consent(),
			'isUserDisabled' => self::is_current_user_ai_disabled(),
			'isBlockedBySite' => self::is_ai_blocked_by_site(),
			'isPluginInstalled' => Hints::is_plugin_installed( 'angie' ),
			'canSaveSiteConsent' => current_user_can( 'manage_options' ),
			'isDebug' => Utils::is_elementor_debug(),
			'isConnected' => $angie_connect_config['isConnected'],
			'connectUrl' => $angie_connect_config['connectUrl'],
			'iframeOrigin' => self::get_angie_iframe_origin(),
		] );
	}

	public function get_angie_connect_config( string $utm_medium = 'wp-dash' ): array {
		$connect = Plugin::$instance->common->get_component( 'connect' );
		$app = $connect ? $connect->get_app( 'ai' ) : null;

		if ( ! $app ) {
			return [
				'isConnected' => false,
				'connectUrl' => '',
			];
		}

		return [
			'isConnected' => $app->is_connected(),
			'connectUrl' => $this->get_ai_connect_url( 'angie-panel', $utm_medium ),
		];
	}

	private function register_ai_in_panels_experiment(): void {
		Plugin::$instance->experiments->add_feature( self::get_ai_in_panels_experimental_data() );
	}

	private function add_ai_packages( array $packages ): array {
		if ( ! self::is_ai_in_panels_active() ) {
			return $packages;
		}

		$packages[] = self::AI_FLOATING_PANELS_PACKAGE;
		$packages[] = self::AI_PACKAGE;
		$packages[] = self::AI_CONSENT_PACKAGE;
		$packages[] = self::AI_PANEL_PACKAGE;
		$packages[] = self::AI_ENTRY_POINTS_PACKAGE;

		return array_values( array_unique( $packages ) );
	}

	private function register_consent_route(): void {
		register_rest_route( 'elementor/v1', '/ai/site-consent', [
			'methods'             => 'POST',
			'callback'            => fn() => $this->handle_save_consent(),
			'permission_callback' => fn() => current_user_can( 'manage_options' ),
		] );

		register_rest_route( 'elementor/v1', '/ai/consent', [
			[
				'methods'             => 'POST',
				'callback'            => fn() => $this->handle_save_user_ai_consent(),
				'permission_callback' => fn() => current_user_can( 'edit_posts' ),
			],
			[
				'methods'             => 'DELETE',
				'callback'            => fn() => $this->handle_revoke_user_ai_consent(),
				'permission_callback' => fn() => current_user_can( 'edit_posts' ),
			],
		] );
	}

	private function handle_save_user_ai_consent(): \WP_REST_Response {
		self::record_user_ai_consent( get_current_user_id() );

		return new \WP_REST_Response( [ 'success' => true ], 200 );
	}

	private function handle_revoke_user_ai_consent(): \WP_REST_Response {
		$user_id = get_current_user_id();

		delete_user_meta( $user_id, self::AI_USER_CONSENT_META_KEY );
		update_user_meta( $user_id, self::AI_USER_CONSENT_REVOKED_META_KEY, true );

		return new \WP_REST_Response( [ 'success' => true ], 200 );
	}

	private function handle_save_consent(): \WP_REST_Response {
		update_option( self::AI_SITE_CONSENT_OPTION, 'yes' );

		return new \WP_REST_Response( [ 'success' => true ], 200 );
	}

	public function handle_kit_install( $imported_data ) {
		if ( ! $this->is_ai_enabled() ) {
			return;
		}

		if ( ! isset( $imported_data['status'] ) || 'success' !== $imported_data['status'] ) {
			return;
		}

		if ( ! isset( $imported_data['runner'] ) || 'site-settings' !== $imported_data['runner'] ) {
			return;
		}

		if ( ! isset( $imported_data['configData']['lastImportedSession']['instance_data']['site_settings']['settings']['ai'] ) ) {
			return;
		}

		$is_connected = $this->get_ai_app()->is_connected() && User::get_introduction_meta( 'ai_get_started' );

		if ( ! $is_connected ) {
			return;
		}

		$last_imported_session = $imported_data['configData']['lastImportedSession'];
		$imported_ai_data = $last_imported_session['instance_data']['site_settings']['settings']['ai'];

		$this->get_ai_app()->send_event( [
			'name' => 'kit_installed',
			'data' => $imported_ai_data,
			'client' => [
				'name' => 'elementor',
				'version' => ELEMENTOR_VERSION,
				'session_id' => $last_imported_session['session_id'],
			],
		] );
	}

	/**
	 * ED-26128 — Hover Transform "Animate With AI" host control for Angie.
	 *
	 * @param Element_Base $element Element.
	 * @return void
	 */
	public function register_ai_hover_effect_control( Element_Base $element ) {
		if ( $element->get_controls( 'ai_hover_animation' ) ) {
			return;
		}

		$element->start_controls_section(
			'section_ai_hover_animation',
			[
				'label' => esc_html__( 'Animate With AI', 'elementor' ),
				'tab' => Controls_Manager::TAB_ADVANCED,
			]
		);

		$element->add_control(
			'ai_hover_animation',
			[
				'label' => esc_html__( 'Animate With AI', 'elementor' ),
				'type' => Controls_Manager::RAW_HTML,
				'raw' => '
<style>
  .elementor-control-ai_hover_animation .elementor-control-content {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
  .elementor-control-ai_hover_animation .elementor-control-raw-html {
  	display: none;
  }
</style>',
				'render_type' => 'none',
				'ai' => [
					'active' => true,
					'type' => 'hover_animation',
				],
			]
		);

		$element->end_controls_section();
	}

	/**
	 * ED-26128 — Motion Effects "Animate With AI" host control for Angie (Pro).
	 *
	 * @param Element_Base $element Element.
	 * @return void
	 */
	public function register_ai_motion_effect_control( $element ) {
		if ( Utils::has_pro() && ! $element->get_controls( 'ai_animation' ) ) {
			$element->add_control(
				'ai_animation',
				[
					'label' => esc_html__( 'Animate With AI', 'elementor' ),
					'type' => Controls_Manager::RAW_HTML,
					'raw' => '
	<style>
	.elementor-control-ai_animation .elementor-control-content {
		display: flex;
		flex-direction: row;
		justify-content: space-between;
		align-items: center;
	}
	.elementor-control-ai_animation .elementor-control-raw-html {
		display: none;
	}
	</style>',
					'render_type' => 'none',
					'ai' => [
						'active' => true,
						'type' => 'animation',
					],
				]
			);
		}
	}

	/**
	 * Every script that localizes `ElementorAiConfig` overwrites the same global, so they must share one shape.
	 *
	 * @return array
	 */
	private function get_ai_config(): array {
		return [
			'is_get_started' => User::get_introduction_meta( 'ai_get_started' ),
			'connect_url' => $this->get_ai_connect_url(),
		];
	}

	public function remove_temporary_containers( $data ) {
		if ( empty( $data['elements'] ) || ! is_array( $data['elements'] ) ) {
			return $data;
		}

		$data['elements'] = array_filter( $data['elements'], function( $element ) {
			$is_preview_container = isset( $element['id'] ) && strpos( $element['id'], 'e-ai-preview-container' ) === 0;
			$is_screenshot_container = isset( $element['id'] ) && strpos( $element['id'], 'e-ai-screenshot-container' ) === 0;

			return ! $is_preview_container && ! $is_screenshot_container;
		} );

		return $data;
	}

	private function get_ai_app(): Ai {
		return Plugin::$instance->common->get_component( 'connect' )->get_app( 'ai' );
	}

	private function get_ai_connect_url( string $utm_source = 'ai-popup', string $utm_medium = 'wp-dash' ) {
		$app = $this->get_ai_app();

		return $app->get_admin_url( 'authorize', [
			'utm_source' => $utm_source,
			'utm_campaign' => 'connect-account',
			'utm_medium' => $utm_medium,
			'source' => 'generic',
		] );
	}
}
