<?php
namespace Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Runners;

use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Site_Settings as Import_Site_Settings;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor
 * @group Elementor/ImportExportCustomization
 * @group Elementor/ImportExportCustomization/Runners
 */
class Test_Site_Settings_Theme_Permissions extends Elementor_Test_Base {

	public function test_import_theme__skips_install_and_switch_without_theme_capabilities() {
		// Arrange
		wp_set_current_user( $this->factory()->user->create( [ 'role' => 'editor' ] ) );

		$runner = $this->getMockBuilder( Import_Site_Settings::class )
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

	public function test_import_theme__skips_for_single_site_admin_on_multisite() {
		// Arrange
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Requires multisite.' );
		}

		wp_set_current_user( $this->factory()->user->create( [ 'role' => 'administrator' ] ) );

		$runner = $this->getMockBuilder( Import_Site_Settings::class )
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
	}
}
