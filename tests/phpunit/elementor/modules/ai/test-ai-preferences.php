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

		parent::tear_down();
	}

	public function test_ai_assistant_row_hidden_when_site_setting_disabled() {
		// Arrange
		$this->act_as_admin();
		update_option( Module::AI_ASSISTANT_SITE_OPTION, Module::AI_ASSISTANT_DISABLED );
		$preferences = new Preferences();
		$user = get_userdata( get_current_user_id() );

		// Act
		ob_start();
		$reflection = new \ReflectionClass( $preferences );
		$method = $reflection->getMethod( 'add_personal_options_settings' );
		$method->setAccessible( true );
		$method->invoke( $preferences, $user );
		$html = ob_get_clean();

		// Assert
		$this->assertStringNotContainsString( Module::AI_USER_DISABLED_META_KEY, $html );
	}

	public function test_ai_assistant_preference_saves_disabled_meta() {
		// Arrange
		$this->act_as_admin();
		$user_id = get_current_user_id();
		$_POST['_wpnonce'] = wp_create_nonce( 'update-user_' . $user_id );
		$_POST[ Preferences::ENABLE_AI ] = '1';
		$_POST[ Module::AI_USER_DISABLED_META_KEY ] = Module::AI_ASSISTANT_DISABLED;
		$preferences = new Preferences();

		// Act
		$reflection = new \ReflectionClass( $preferences );
		$method = $reflection->getMethod( 'update_personal_options_settings' );
		$method->setAccessible( true );
		$method->invoke( $preferences, $user_id );

		// Assert
		$this->assertTrue( Module::is_current_user_ai_disabled() );
	}

	public function test_ai_assistant_preference_clears_meta_when_enabled() {
		// Arrange
		$this->act_as_admin();
		$user_id = get_current_user_id();
		update_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true );
		$_POST['_wpnonce'] = wp_create_nonce( 'update-user_' . $user_id );
		$_POST[ Preferences::ENABLE_AI ] = '1';
		$_POST[ Module::AI_USER_DISABLED_META_KEY ] = Module::AI_ASSISTANT_ENABLED;
		$preferences = new Preferences();

		// Act
		$reflection = new \ReflectionClass( $preferences );
		$method = $reflection->getMethod( 'update_personal_options_settings' );
		$method->setAccessible( true );
		$method->invoke( $preferences, $user_id );

		// Assert
		$this->assertEmpty( get_user_meta( $user_id, Module::AI_USER_DISABLED_META_KEY, true ) );
	}
}