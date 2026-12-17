<?php
namespace Elementor\Testing\Modules\Components;

use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\Components\Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Module extends Elementor_Test_Base {
	public function setUp(): void {
		parent::setUp();

		Plugin::$instance->experiments->set_feature_default_state( AtomicWidgetsModule::EXPERIMENT_NAME, 'active' );
		new Module();
	}

	public function test_removes_pro_components_package_from_pro_editor_v2_packages() {
		// Arrange
		$packages = [
			'editor-controls-extended',
			'editor-components-extended',
			'editor-canvas-extended',
		];

		// Act
		$filtered = apply_filters( 'elementor-pro/editor/v2/packages', $packages );

		// Assert
		$this->assertSame(
			[
				'editor-controls-extended',
				'editor-canvas-extended',
			],
			$filtered
		);
	}
}
