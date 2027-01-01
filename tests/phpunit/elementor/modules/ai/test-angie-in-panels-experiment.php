<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Ai;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\Ai\Module;
use Elementor\Modules\Ai\Preferences;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Angie_In_Panels_Experiment extends Elementor_Test_Base {

	const ANGIE_SCRIPT_HANDLE = 'elementor-v2-editor-angie';

	const MOCK_ANGIE_CONNECT_URL = 'https://example.test/angie-connect';

	private $ai_app_mock;

	private $original_connect;

	private $original_experiment_default_state;

	public function set_up() {
		parent::set_up();

		$this->mock_ai_connect_app( false, self::MOCK_ANGIE_CONNECT_URL );

		$this->original_experiment_default_state = Plugin::$instance->experiments
			->get_features( Module::AI_IN_PANELS_EXPERIMENT_NAME )['default'];

		Plugin::$instance->experiments->remove_feature( Module::AI_IN_PANELS_EXPERIMENT_NAME );
		delete_option( Experiments_Manager::OPTION_PREFIX . Module::AI_IN_PANELS_EXPERIMENT_NAME );
		Plugin::$instance->experiments->add_feature( Module::get_ai_in_panels_experimental_data() );

		// The tests bootstrap activates every registered experiment, so restore the real default.
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);
	}

	public function tear_down() {
		if ( $this->original_connect ) {
			Plugin::$instance->common->add_component( 'connect', $this->original_connect );
		}

		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			$this->original_experiment_default_state
		);

		delete_option( Experiments_Manager::OPTION_PREFIX . Module::AI_IN_PANELS_EXPERIMENT_NAME );
		delete_option( Module::AI_SITE_CONSENT_OPTION );
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
		delete_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY );
		delete_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_REVOKED_META_KEY );
		delete_user_option( get_current_user_id(), Preferences::ENABLE_AI );
		delete_user_meta( get_current_user_id(), \Elementor\User::INTRODUCTION_KEY );
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
		remove_all_filters( 'pre_option_active_plugins' );
		wp_deregister_script( self::ANGIE_SCRIPT_HANDLE );

		parent::tear_down();
	}

	public function test_is_angie_enabled__false_without_consent_or_plugin() {
		$this->activate_experiment();

		// Act & Assert
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	public function test_is_angie_enabled__true_with_consent() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		$this->set_user_consent( Module::AI_USER_CONSENT_VERSION );

		$this->activate_experiment();

		// Act & Assert
		$this->assertTrue( Module::is_ai_assistant_enabled() );
	}

	public function test_is_angie_enabled__true_with_active_plugin() {
		// Arrange
		add_filter( 'pre_option_active_plugins', fn() => [ 'angie/angie.php' ] );

		$this->activate_experiment();

		// Act & Assert
		$this->assertTrue( Module::is_ai_assistant_enabled() );
	}

	public function test_is_angie_enabled__false_when_blocked_by_site() {
		// Arrange
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );
		$this->activate_experiment();

		// Act & Assert
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	public function test_is_angie_enabled__false_when_experiment_inactive() {
		// Arrange
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );

		// Act & Assert
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	private function activate_experiment(): void {
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
	}

	public function test_is_angie_enabled__false_when_user_disabled() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );
		$this->activate_experiment();

		// Act & Assert
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	private function set_user_consent( int $version ): void {
		update_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY, [
			'version' => $version,
			'timestamp' => time(),
		] );
	}

	private function set_legacy_consent(): void {
		\Elementor\User::set_introduction_viewed( [ 'introductionKey' => 'ai_get_started' ] );
	}

	/**
	 * @dataProvider consent_gate_provider
	 */
	public function test_is_angie_enabled__consent_gate_combinations( bool $site_consent, string $user_consent, bool $opted_out, bool $site_blocked, bool $expected ) {
		// Arrange
		$this->act_as_admin();
		$this->activate_experiment();

		if ( $site_consent ) {
			update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		}

		if ( 'current' === $user_consent ) {
			$this->set_user_consent( Module::AI_USER_CONSENT_VERSION );
		} elseif ( 'old' === $user_consent ) {
			$this->set_user_consent( Module::AI_USER_CONSENT_VERSION - 1 );
		} elseif ( 'legacy' === $user_consent ) {
			$this->set_legacy_consent();
		}

		if ( $opted_out ) {
			update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );
		}

		if ( $site_blocked ) {
			update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );
		}

		// Act & Assert
		$this->assertSame( $expected, Module::is_ai_assistant_enabled() );
	}

	public function consent_gate_provider(): array {
		return [
			'all consents current' => [ true, 'current', false, false, true ],
			'site consent off' => [ false, 'current', false, false, false ],
			'user consent missing' => [ true, 'missing', false, false, false ],
			'user consent old version' => [ true, 'old', false, false, false ],
			'legacy ai_get_started' => [ true, 'legacy', false, false, true ],
			'legacy without site consent' => [ false, 'legacy', false, false, false ],
			'user opt-out' => [ true, 'current', true, false, false ],
			'site block' => [ true, 'current', false, true, false ],
		];
	}

	public function test_print_ai_config__legacy_consent_writes_new_meta_on_first_boot() {
		// Arrange
		$this->act_as_admin();
		$this->activate_experiment();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		$this->set_legacy_consent();
		$this->register_angie_script();

		// Act
		$this->get_ai_module()->print_ai_config();

		// Assert
		$meta = get_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY, true );
		$this->assertSame( Module::AI_USER_CONSENT_VERSION, $meta['version'] );
		$this->assertStringContainsString( '"hasConsent":true', implode( '', wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) );
	}

	public function test_consent_routes__record_then_revoke_asks_again_even_with_legacy_flag() {
		// Arrange
		$this->act_as_admin();
		$this->activate_experiment();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		$this->set_legacy_consent();
		do_action( 'rest_api_init' );

		// Act
		$record = rest_do_request( new \WP_REST_Request( 'POST', '/elementor/v1/ai/consent' ) );
		$enabled_after_record = Module::is_ai_assistant_enabled();
		$revoke = rest_do_request( new \WP_REST_Request( 'DELETE', '/elementor/v1/ai/consent' ) );

		// Assert
		$this->assertSame( 200, $record->get_status() );
		$this->assertTrue( $enabled_after_record );
		$this->assertSame( 200, $revoke->get_status() );
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	public function test_consent_route__rejects_user_without_edit_posts() {
		// Arrange
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'subscriber' ] ) );
		do_action( 'rest_api_init' );

		// Act
		$response = rest_do_request( new \WP_REST_Request( 'POST', '/elementor/v1/ai/consent' ) );

		// Assert
		$this->assertSame( 403, $response->get_status() );
	}

	public function test_experiment_is_registered_as_default_active() {
		// Arrange
		$data = Module::get_ai_in_panels_experimental_data();

		// Act & Assert
		$this->assertSame( Module::AI_IN_PANELS_EXPERIMENT_NAME, $data['name'] );
		$this->assertTrue( $data['hidden'] );
		$this->assertSame( Experiments_Manager::STATE_ACTIVE, $data['default'] );
		$this->assertSame( Experiments_Manager::RELEASE_STATUS_STABLE, $data['release_status'] );
		$this->assertSame(
			'AI in the Editor: load AI from Elementor Core in a docked panel, with AI entry points across the Editor.',
			$data['description']
		);
	}

	public function test_editor_angie_package_is_registered_only_when_experiment_is_active() {
		// Arrange.
		delete_option( Experiments_Manager::OPTION_PREFIX . Module::AI_IN_PANELS_EXPERIMENT_NAME );
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);

		// Act.
		$inactive_packages = apply_filters( 'elementor/editor/v2/packages', [] );

		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		$active_packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertNotContains( Module::AI_PACKAGE, $inactive_packages );
		$this->assertContains( Module::AI_PACKAGE, $active_packages );
		$this->assertNotContains( Module::AI_ENTRY_POINTS_PACKAGE, $inactive_packages );
		$this->assertContains( Module::AI_ENTRY_POINTS_PACKAGE, $active_packages );
	}

	public function test_floating_panels_package_is_registered_with_angie_when_page_audit_is_inactive() {
		// Arrange.
		$audit_experiment = 'e_page_audit';
		$original_audit_default = Plugin::$instance->experiments->get_features( $audit_experiment )['default'] ?? null;

		delete_option( Experiments_Manager::OPTION_PREFIX . $audit_experiment );
		Plugin::$instance->experiments->set_feature_default_state(
			$audit_experiment,
			Experiments_Manager::STATE_INACTIVE
		);
		delete_option( Experiments_Manager::OPTION_PREFIX . Module::AI_IN_PANELS_EXPERIMENT_NAME );
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_INACTIVE
		);

		// Act.
		$inactive_packages = apply_filters( 'elementor/editor/v2/packages', [] );

		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		$active_packages = apply_filters( 'elementor/editor/v2/packages', [] );

		if ( null !== $original_audit_default ) {
			Plugin::$instance->experiments->set_feature_default_state( $audit_experiment, $original_audit_default );
		}

		// Assert.
		$this->assertNotContains( Module::AI_FLOATING_PANELS_PACKAGE, $inactive_packages );
		$this->assertNotContains( Module::AI_PANEL_PACKAGE, $inactive_packages );
		$this->assertContains( Module::AI_FLOATING_PANELS_PACKAGE, $active_packages );
		$this->assertContains( Module::AI_PANEL_PACKAGE, $active_packages );
		$this->assertContains( Module::AI_CONSENT_PACKAGE, $active_packages );
		$this->assertContains( Module::AI_PACKAGE, $active_packages );
	}

	public function test_angie_packages_load_when_show_ai_is_disabled() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );

		// Act.
		$packages = apply_filters( 'elementor/editor/v2/packages', [] );

		// Assert.
		$this->assertContains( Module::AI_PACKAGE, $packages );
		$this->assertContains( Module::AI_PANEL_PACKAGE, $packages );
		$this->assertContains( Module::AI_CONSENT_PACKAGE, $packages );
		$this->assertContains( Module::AI_FLOATING_PANELS_PACKAGE, $packages );
		$this->assertContains( Module::AI_ENTRY_POINTS_PACKAGE, $packages );
	}

	public function test_print_ai_config_prints_nothing_when_experiment_is_inactive() {
		// Arrange.
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$this->assertFalse( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) );
	}

	/**
	 * @dataProvider angie_plugin_active_provider
	 */
	public function test_print_ai_config_prints_angie_plugin_state( array $active_plugins, string $expected_config ) {
		// Arrange.
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		add_filter( 'pre_option_active_plugins', static fn() => $active_plugins );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$this->assertSame(
			[ 'var elementorEditorAngie = ' . $expected_config . ';' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function angie_plugin_active_provider(): array {
		$connect_flags = '"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';
		$shared_flags = '"isExperimentActive":true,"hasConsent":false,"hasSiteConsent":false,"isUserDisabled":false,"isBlockedBySite":false,"isPluginInstalled":false,"canSaveSiteConsent":false,"isDebug":true,' . $connect_flags;

		return [
			'angie plugin active' => [ [ 'angie/angie.php' ], '{"isAngiePluginActive":true,"showEntryPoints":true,' . $shared_flags . '}' ],
			'angie plugin inactive without consent' => [ [], '{"isAngiePluginActive":false,"showEntryPoints":true,' . $shared_flags . '}' ],
		];
	}

	public function test_print_ai_config_hides_entry_points_when_ai_is_blocked_by_site() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		update_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY, [ 'version' => Module::AI_USER_CONSENT_VERSION ] );
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );
		add_filter( 'pre_option_active_plugins', static fn() => [] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":true,"hasSiteConsent":true,"isUserDisabled":false,"isBlockedBySite":true,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":false,"showEntryPoints":false,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function test_print_ai_config_shows_entry_points_when_enabled_and_consented() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		update_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY, [ 'version' => Module::AI_USER_CONSENT_VERSION ] );
		add_filter( 'pre_option_active_plugins', static fn() => [] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":true,"hasSiteConsent":true,"isUserDisabled":false,"isBlockedBySite":false,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":false,"showEntryPoints":true,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function test_print_ai_config_hides_entry_points_when_ai_is_disabled_for_user() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		update_user_meta( get_current_user_id(), Module::AI_USER_CONSENT_META_KEY, [ 'version' => Module::AI_USER_CONSENT_VERSION ] );
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );
		add_filter( 'pre_option_active_plugins', static fn() => [] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":true,"hasSiteConsent":true,"isUserDisabled":true,"isBlockedBySite":false,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":false,"showEntryPoints":false,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function test_print_ai_config_hides_entry_points_when_angie_plugin_is_active_and_blocked_by_site() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );
		add_filter( 'pre_option_active_plugins', static fn() => [ 'angie/angie.php' ] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":false,"hasSiteConsent":false,"isUserDisabled":false,"isBlockedBySite":true,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":true,"showEntryPoints":false,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function test_print_ai_config_hides_entry_points_when_show_ai_is_disabled() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_ACTIVE
		);
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );
		add_filter( 'pre_option_active_plugins', static fn() => [] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":false,"hasSiteConsent":false,"isUserDisabled":true,"isBlockedBySite":false,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":false,"showEntryPoints":false,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);
	}

	public function test_print_ai_config_hides_entry_points_when_container_experiment_is_inactive() {
		// Arrange.
		$original_container_default = Plugin::$instance->experiments->get_features( 'container' )['default'] ?? null;
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		delete_option( Experiments_Manager::OPTION_PREFIX . 'container' );
		Plugin::$instance->experiments->set_feature_default_state(
			'container',
			Experiments_Manager::STATE_INACTIVE
		);
		add_filter( 'pre_option_active_plugins', static fn() => [] );
		$this->register_angie_script();

		// Act.
		$this->get_ai_module()->print_ai_config();

		// Assert.
		$shared_flags = '"isExperimentActive":true,"hasConsent":false,"hasSiteConsent":false,"isUserDisabled":false,"isBlockedBySite":false,"isPluginInstalled":false,"canSaveSiteConsent":true,"isDebug":true,"isConnected":false,"connectUrl":"https:\/\/example.test\/angie-connect","iframeOrigin":null';

		$this->assertSame(
			[ 'var elementorEditorAngie = {"isAngiePluginActive":false,"showEntryPoints":false,' . $shared_flags . '};' ],
			array_values( array_filter( wp_scripts()->get_data( self::ANGIE_SCRIPT_HANDLE, 'before' ) ) )
		);

		if ( null !== $original_container_default ) {
			Plugin::$instance->experiments->set_feature_default_state( 'container', $original_container_default );
		}
	}

	public function test_experiment_can_be_activated() {
		// Arrange
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);

		// Act
		$is_active = Module::is_ai_in_panels_active();

		// Assert
		$this->assertTrue( $is_active );
	}

	public function test_is_angie_in_panels_active_is_false_by_default() {
		// Act & Assert
		$this->assertFalse( Module::is_ai_in_panels_active() );
	}

	public function test_consent_route_saves_option_for_admin() {
		// Arrange.
		$this->act_as_admin();
		delete_option( Module::AI_SITE_CONSENT_OPTION );

		$request = new \WP_REST_Request( 'POST', '/elementor/v1/ai/site-consent' );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( 200, $response->get_status() );
		$this->assertSame( [ 'success' => true ], $response->get_data() );
		$this->assertSame( 'yes', get_option( Module::AI_SITE_CONSENT_OPTION ) );
	}

	public function test_consent_route_requires_manage_options() {
		// Arrange.
		$this->act_as_editor();
		delete_option( Module::AI_SITE_CONSENT_OPTION );

		$request = new \WP_REST_Request( 'POST', '/elementor/v1/ai/site-consent' );

		// Act.
		$response = rest_do_request( $request );

		// Assert.
		$this->assertSame( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertFalse( get_option( Module::AI_SITE_CONSENT_OPTION ) );
	}

	private function register_angie_script(): void {
		wp_register_script( self::ANGIE_SCRIPT_HANDLE, 'angie.js', [], '1.0.0', true );
	}

	public function test_is_ai_assistant_enabled__false_when_elementor_enable_ai_unchecked() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		$this->set_user_consent( Module::AI_USER_CONSENT_VERSION );
		update_user_option( get_current_user_id(), Preferences::ENABLE_AI, '0' );
		$this->activate_experiment();

		// Act & Assert
		$this->assertTrue( Module::is_current_user_ai_disabled() );
		$this->assertFalse( Module::is_ai_assistant_enabled() );
	}

	public function test_is_ai_assistant_enabled__true_when_site_and_user_allow() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_SITE_CONSENT_OPTION, 'yes' );
		$this->set_user_consent( Module::AI_USER_CONSENT_VERSION );
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_ENABLED );
		$this->activate_experiment();

		// Act & Assert
		$this->assertFalse( Module::is_current_user_ai_disabled() );
		$this->assertTrue( Module::is_ai_assistant_enabled() );
	}

	public function test_get_angie_connect_config_returns_connection_state() {
		// Arrange
		$this->mock_ai_connect_app( true, self::MOCK_ANGIE_CONNECT_URL );

		// Act
		$config = $this->get_ai_module()->get_angie_connect_config();

		// Assert
		$this->assertSame(
			[
				'isConnected' => true,
				'connectUrl' => self::MOCK_ANGIE_CONNECT_URL,
			],
			$config
		);
	}

	public function test_get_angie_connect_config_returns_not_connected_when_ai_app_is_missing() {
		// Arrange — the Connect module is registered but `get_app( 'ai' )` returns null,
		// e.g. the AI app component was never booted. The panel must not fatal.
		if ( ! $this->original_connect ) {
			$this->original_connect = Plugin::$instance->common->get_component( 'connect' );
		}

		$connect_mock = $this->getMockBuilder( \Elementor\Core\Common\Modules\Connect\Module::class )
			->setMethods( [ 'get_app' ] )
			->getMock();
		$connect_mock->method( 'get_app' )->willReturn( null );

		Plugin::$instance->common->add_component( 'connect', $connect_mock );

		// Act
		$config = $this->get_ai_module()->get_angie_connect_config();

		// Assert
		$this->assertSame(
			[
				'isConnected' => false,
				'connectUrl' => '',
			],
			$config
		);
	}

	public function test_get_angie_connect_config_returns_not_connected_when_connect_module_is_missing() {
		// Arrange — the Connect common module is not registered at all.
		if ( ! $this->original_connect ) {
			$this->original_connect = Plugin::$instance->common->get_component( 'connect' );
		}

		Plugin::$instance->common->add_component( 'connect', false );

		// Act
		$config = $this->get_ai_module()->get_angie_connect_config();

		// Assert
		$this->assertSame(
			[
				'isConnected' => false,
				'connectUrl' => '',
			],
			$config
		);
	}

	public function test_get_angie_iframe_origin_returns_stg_url_when_dev_tools_points_to_stg() {
		// Arrange
		update_option( Module::DEV_TOOLS_ENV_OPTION, Module::DEV_TOOLS_STG_ENV );

		// Act
		$origin = Module::get_angie_iframe_origin();

		// Assert
		$this->assertSame( Module::ANGIE_STG_IFRAME_ORIGIN, $origin );
		delete_option( Module::DEV_TOOLS_ENV_OPTION );
	}

	public function test_get_angie_iframe_origin_returns_null_when_dev_tools_not_pointing_to_stg() {
		// Arrange
		update_option( Module::DEV_TOOLS_ENV_OPTION, 'elementor.com' );

		// Act
		$origin = Module::get_angie_iframe_origin();

		// Assert
		$this->assertNull( $origin );
		delete_option( Module::DEV_TOOLS_ENV_OPTION );
	}

	private function mock_ai_connect_app( bool $is_connected, string $connect_url ): void {
		$this->ai_app_mock = $this->getMockBuilder( \Elementor\Modules\Ai\Connect\Ai::class )
			->disableOriginalConstructor()
			->setMethods( [ 'get_admin_url', 'is_connected' ] )
			->getMock();

		$this->ai_app_mock->method( 'is_connected' )->willReturn( $is_connected );
		$this->ai_app_mock->method( 'get_admin_url' )->willReturn( $connect_url );

		if ( ! $this->original_connect ) {
			$this->original_connect = Plugin::$instance->common->get_component( 'connect' );
		}

		$connect_mock = $this->getMockBuilder( \Elementor\Core\Common\Modules\Connect\Module::class )
			->setMethods( [ 'get_app' ] )
			->getMock();
		$connect_mock->method( 'get_app' )->willReturn( $this->ai_app_mock );

		Plugin::$instance->common->add_component( 'connect', $connect_mock );
	}

	private function get_ai_module(): Module {
		return Plugin::$instance->modules_manager->get_modules( 'ai' );
	}
}
