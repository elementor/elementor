<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Editor\Loader;

use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Editor_Body_View extends Elementor_Test_Base {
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

	private function render_body_view(): string {
		ob_start();

		include ELEMENTOR_PATH . 'core/editor/loader/templates/editor-body-view.php';

		return ob_get_clean();
	}

	public function test_render__shows_the_atomic_loader_for_v4_users() {
		// Arrange.
		( new Opt_In() )->opt_in_v4();

		// Act.
		$html = $this->render_body_view();

		// Assert.
		$this->assertSame( 1, substr_count( $html, 'id="elementor-loading"' ) );
		$this->assertStringContainsString( 'class="e-atomic-loading"', $html );
		$this->assertStringContainsString( 'e-atomic-ring__arc', $html );
		$this->assertStringContainsString( 'class="e-atomic-preview-loading"', $html );
		$this->assertStringNotContainsString( 'eicon-loading', $html );
		$this->assertStringNotContainsString( 'elementor-loader-box', $html );
	}

	public function test_render__keeps_the_legacy_loader_for_other_users() {
		// Arrange.
		( new Opt_In() )->opt_out_v4();

		// Act.
		$html = $this->render_body_view();

		// Assert.
		$this->assertSame( 1, substr_count( $html, 'id="elementor-loading"' ) );
		$this->assertSame( 4, substr_count( $html, 'class="elementor-loader-box"' ) );
		$this->assertStringNotContainsString( 'e-atomic-', $html );
		$this->assertStringContainsString( 'eicon-loading eicon-animation-spin', $html );
	}
}
