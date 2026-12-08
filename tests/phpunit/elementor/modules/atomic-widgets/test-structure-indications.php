<?php

namespace Elementor\Testing\Modules\AtomicWidgets;

use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Modules\AtomicWidgets\StructureIndications\Structure_Indications;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Structure_Indications extends Elementor_Test_Base {
	private array $original_states = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_states = array_column( Plugin::$instance->experiments->get_features(), 'state', 'name' );
	}

	public function tearDown(): void {
		$experiments = Plugin::$instance->experiments;

		foreach ( $this->original_states as $name => $state ) {
			if ( $experiments->get_features( $name )['state'] !== $state ) {
				$experiments->set_feature_state( $name, $state );
			}
		}

		delete_option( Opt_In::OPT_IN_CLICKED_OPTION );

		parent::tearDown();
	}

	private function call( string $method, array $value ): array {
		// Only this class's filter callbacks, so other modules' filters don't run.
		$callback = new \ReflectionMethod( Structure_Indications::class, $method );
		$callback->setAccessible( true );

		return $callback->invoke( new Structure_Indications(), $value );
	}

	// The product's own V4 opt-in and opt-out flows: they switch the V4 and atomic elements experiments together.
	private function set_v4( bool $is_opted_in ): void {
		if ( $is_opted_in ) {
			( new Opt_In() )->opt_in_v4();
		} else {
			( new Opt_In() )->opt_out_v4();
		}
	}

	public function test_is_enabled__for_v4_users_with_atomic_elements() {
		// Arrange.
		$this->set_v4( true );

		// Act.
		$is_enabled = Structure_Indications::is_enabled();

		// Assert.
		$this->assertTrue( $is_enabled );
	}

	public function test_is_enabled__not_for_users_who_did_not_opt_in_to_v4() {
		// Arrange.
		$this->set_v4( false );

		// Act.
		$is_enabled = Structure_Indications::is_enabled();

		// Assert.
		$this->assertFalse( $is_enabled );
	}

	public function test_packages__loads_the_package_for_v4_users_only() {
		// Arrange.
		$this->set_v4( true );
		$v4_packages = $this->call( 'add_package', [] );
		$this->set_v4( false );

		// Act.
		$other_packages = $this->call( 'add_package', [] );

		// Assert.
		$this->assertContains( Structure_Indications::PACKAGE, $v4_packages );
		$this->assertNotContains( Structure_Indications::PACKAGE, $other_packages );
	}

	public function test_config__exposes_custom_css_availability_for_v4_users_only() {
		// Arrange.
		$this->set_v4( true );
		$v4_settings = $this->call( 'add_config', [] );
		$this->set_v4( false );

		// Act.
		$other_settings = $this->call( 'add_config', [] );

		// Assert.
		$this->assertArrayHasKey( 'isCustomCssAvailable', $v4_settings[ Structure_Indications::CONFIG_KEY ] );
		$this->assertArrayNotHasKey( Structure_Indications::CONFIG_KEY, $other_settings );
	}

	public function test_is_custom_css_available__follows_the_custom_css_license_filter() {
		// Arrange.
		$keep_custom_css = fn ( $styles_without_custom_css, $styles ) => $styles;
		$is_available_by_default = Structure_Indications::is_custom_css_available();
		add_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css, 10, 2 );

		// Act.
		$is_available_when_licensed = Structure_Indications::is_custom_css_available();

		// Assert.
		remove_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css, 10 );
		$this->assertFalse( $is_available_by_default );
		$this->assertTrue( $is_available_when_licensed );
	}
}
