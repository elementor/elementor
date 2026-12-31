<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Editor\Loader;

use Elementor\Core\Editor\Loader\Editor_Loading;
use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Editor_Loading extends Elementor_Test_Base {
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

	private function capture( callable $print ): string {
		ob_start();

		$print();

		return ob_get_clean();
	}

	public function test_print_loader__prints_the_ring_loader_for_v4_users() {
		// Arrange.
		( new Opt_In() )->opt_in_v4();

		// Act.
		$html = $this->capture( fn() => Editor_Loading::print_loader() );

		// Assert.
		$this->assertTrue( Editor_Loading::is_atomic() );
		$this->assertStringContainsString( 'class="e-atomic-loader"', $html );
		$this->assertSame( 4, substr_count( $html, 'class="e-atomic-loader__bar"' ) );
		$this->assertSame( 1, substr_count( $html, 'class="e-atomic-ring__arc"' ) );
		$this->assertSame( 1, substr_count( $html, 'e-atomic-ring__arc--soft' ) );
		$this->assertStringNotContainsString( 'elementor-loader-box', $html );
	}

	public function test_print_loader__prints_the_legacy_loader_for_other_users() {
		// Arrange.
		( new Opt_In() )->opt_out_v4();

		// Act.
		$html = $this->capture( fn() => Editor_Loading::print_loader() );

		// Assert.
		$this->assertFalse( Editor_Loading::is_atomic() );
		$this->assertSame( 4, substr_count( $html, 'class="elementor-loader-box"' ) );
		$this->assertStringContainsString( 'elementor-loading-title', $html );
		$this->assertStringNotContainsString( 'e-atomic-', $html );
	}

	public function test_print_ring__prints_the_ring_with_the_given_class() {
		// Act.
		$html = $this->capture( fn() => Editor_Loading::print_ring( 'my-ring' ) );

		// Assert.
		$this->assertStringContainsString( 'class="e-atomic-ring my-ring"', $html );
		$this->assertSame( 1, substr_count( $html, 'e-atomic-ring__track' ) );
	}

	public function test_template_library__uses_the_shared_loader() {
		// Arrange.
		( new Opt_In() )->opt_in_v4();

		// Act. The templates file calls `$this->get_assets_base_url()`, so render it bound to the common app.
		$render = function ( string $path ): string {
			ob_start();
			include $path;
			return ob_get_clean();
		};

		$html = $render->call( Plugin::$instance->common, ELEMENTOR_PATH . 'includes/editor-templates/templates.php' );

		// Assert.
		$loading_template = explode( '</script>', explode( 'id="tmpl-elementor-template-library-loading"', $html )[1] )[0];

		$this->assertStringContainsString( 'class="e-atomic-loader"', $loading_template );
		$this->assertStringNotContainsString( 'elementor-loader-box', $loading_template );
	}

	public function test_app_config__exposes_the_editor_v4_flag() {
		// Arrange.
		( new Opt_In() )->opt_in_v4();

		// Act.
		$settings = Plugin::$instance->app->get_settings();

		// Assert.
		$this->assertTrue( $settings['is_editor_v4'] );
	}
}
