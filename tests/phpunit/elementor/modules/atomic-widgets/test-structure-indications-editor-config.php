<?php

use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Defines ELEMENTOR_PRO_VERSION and loads the Pro license mock — isolate so the full suite is not affected.
 *
 * @runTestsInSeparateProcesses
 * @preserveGlobalState disabled
 */
class Test_Structure_Indications_Editor_Config extends Elementor_Test_Base {
	private bool $pro_version_was_defined = false;

	public function set_up() {
		require_once __DIR__ . '/../components/mocks/mock-pro-license-api.php';

		parent::set_up();

		update_option( 'elementor_experiment-e_atomic_elements', 'active' );

		$this->pro_version_was_defined = defined( 'ELEMENTOR_PRO_VERSION' );

		if ( ! $this->pro_version_was_defined ) {
			define( 'ELEMENTOR_PRO_VERSION', '3.35.0' );
		}

		\Mock_Pro_License_API::reset();
		\Mock_Pro_License_API::set_license_state( true );
	}

	public function tear_down() {
		\Mock_Pro_License_API::set_license_state( false );
		\Mock_Pro_License_API::reset();

		parent::tear_down();
	}

	public function test_editor_config__exposes_custom_css_when_license_includes_atomic_custom_css() {
		// Arrange.
		\Mock_Pro_License_API::set_features( [ 'atomic-custom-css' ] );

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$this->assertTrue( $settings['structureIndications']['isCustomCssAvailable'] ?? false );
	}

	public function test_editor_config__hides_custom_css_for_license_without_atomic_custom_css() {
		// Arrange.
		\Mock_Pro_License_API::set_features( [] );

		// Act.
		$settings = apply_filters( 'elementor/editor/localize_settings', [] );

		// Assert.
		$this->assertFalse( $settings['structureIndications']['isCustomCssAvailable'] ?? true );
	}
}