<?php
namespace Elementor\Tests\Phpunit\Elementor\App\ImportExport\Runners;

use Elementor\App\Modules\ImportExport\Runners\Import\Site_Settings;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor
 * @group Elementor/ImportExport
 * @group Elementor/ImportExport/Runners
 */
class Test_Site_Settings_Theme_Permissions extends Elementor_Test_Base {

	public function test_import_theme__skips_install_and_switch_without_theme_capabilities() {
		// Arrange
		wp_set_current_user( $this->factory()->user->create( [ 'role' => 'editor' ] ) );

		$runner = $this->getMockBuilder( Site_Settings::class )
			->onlyMethods( [ 'get_theme_upgrader' ] )
			->getMock();
		$runner->expects( $this->never() )->method( 'get_theme_upgrader' );

		$data = [
			'site_settings' => [
				'theme' => [
					'slug' => 'not-installed-theme',
					'name' => 'Not Installed Theme',
					'version' => '1.0.0',
				],
			],
		];

		// Act
		$result = $runner->import_theme( $data );

		// Assert
		$this->assertArrayHasKey( 'not-installed-theme', $result['failed'] );
		$this->assertArrayNotHasKey( 'succeed', $result );
	}
}
