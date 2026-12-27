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

class Test_Ai_Preferences extends Elementor_Test_Base {

	public function set_up() {
		parent::set_up();

		delete_option( Experiments_Manager::OPTION_PREFIX . Module::AI_IN_PANELS_EXPERIMENT_NAME );
		Plugin::$instance->experiments->add_feature( Module::get_ai_in_panels_experimental_data() );
		Plugin::$instance->experiments->set_feature_default_state(
			Module::AI_IN_PANELS_EXPERIMENT_NAME,
			Experiments_Manager::STATE_ACTIVE
		);
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
	}

	public function tear_down() {
		delete_option( Module::AI_ASSISTANT_SITE_OPTION );
		delete_user_meta( get_current_user_id(), Module::AI_USER_DISABLED_META_KEY );
		delete_user_option( get_current_user_id(), Preferences::ENABLE_AI );
		$_POST = [];

		parent::tear_down();
	}

	public function test_profile_shows_only_the_enable_checkbox() {
		// Arrange
		$this->act_as_admin();

		// Act
		$html = $this->render_personal_options();

		// Assert
		$this->assertStringContainsString( 'name="' . Preferences::ENABLE_AI . '"', $html );
		$this->assertStringNotContainsString( Module::AI_USER_DISABLED_META_KEY, $html );
		$this->assertStringNotContainsString( '<select', $html );
	}

	public function test_profile_has_no_assistant_dropdown_when_site_setting_disabled() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );

		// Act
		$html = $this->render_personal_options();

		// Assert
		$this->assertStringNotContainsString( Module::AI_USER_DISABLED_META_KEY, $html );
	}

	public function test_saving_profile_ignores_a_posted_assistant_value() {
		// Arrange
		$this->act_as_admin();
		$user_id = get_current_user_id();
		$_POST['_wpnonce'] = wp_create_nonce( 'update-user_' . $user_id );
		$_POST[ Preferences::ENABLE_AI ] = '1';
		$_POST[ Module::AI_USER_DISABLED_META_KEY ] = Module::AI_ASSISTANT_DISABLED;

		// Act
		$this->save_personal_options( $user_id );

		// Assert
		$this->assertEmpty( get_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true ) );
		$this->assertFalse( Module::is_current_user_ai_disabled() );
	}

	public function test_saving_profile_keeps_a_previously_saved_assistant_opt_out() {
		// Arrange
		$this->act_as_admin();
		$user_id = get_current_user_id();
		update_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true );
		$_POST['_wpnonce'] = wp_create_nonce( 'update-user_' . $user_id );
		$_POST[ Preferences::ENABLE_AI ] = '1';
		$_POST[ Module::AI_USER_DISABLED_META_KEY ] = Module::AI_ASSISTANT_ENABLED;

		// Act
		$this->save_personal_options( $user_id );

		// Assert
		$this->assertNotEmpty( get_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true ) );
		$this->assertTrue( Module::is_current_user_ai_disabled() );
	}

	public function test_saving_profile_still_saves_the_enable_checkbox() {
		// Arrange
		$this->act_as_admin();
		$user_id = get_current_user_id();
		$_POST['_wpnonce'] = wp_create_nonce( 'update-user_' . $user_id );
		unset( $_POST[ Preferences::ENABLE_AI ] );

		// Act
		$this->save_personal_options( $user_id );

		// Assert
		$this->assertFalse( Preferences::is_ai_enabled( $user_id ) );
	}

	private function render_personal_options(): string {
		$preferences = new Preferences();
		$method = ( new \ReflectionClass( $preferences ) )->getMethod( 'add_personal_options_settings' );
		$method->setAccessible( true );

		ob_start();
		$method->invoke( $preferences, get_userdata( get_current_user_id() ) );

		return ob_get_clean();
	}

	private function save_personal_options( int $user_id ): void {
		$preferences = new Preferences();
		$method = ( new \ReflectionClass( $preferences ) )->getMethod( 'update_personal_options_settings' );
		$method->setAccessible( true );
		$method->invoke( $preferences, $user_id );
	}
}
