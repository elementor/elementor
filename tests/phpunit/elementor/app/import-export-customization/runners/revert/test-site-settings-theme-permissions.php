<?php
namespace Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Runners\Revert;

use Elementor\App\Modules\ImportExport\Runners\Revert\Site_Settings as Legacy_Revert_Site_Settings;
use Elementor\App\Modules\ImportExportCustomization\Runners\Revert\Site_Settings as Revert_Site_Settings;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor
 * @group Elementor/ImportExportCustomization
 * @group Elementor/ImportExportCustomization/Runners
 */
class Test_Site_Settings_Theme_Permissions extends Elementor_Test_Base {

	const INSTALLED_THEME_SLUG = 'installed-theme';
	const MISSING_PREVIOUS_THEME_SLUG = 'missing-previous-theme';

	public function runner_classes_provider() {
		return [
			'import-export-customization' => [ Revert_Site_Settings::class ],
			'import-export' => [ Legacy_Revert_Site_Settings::class ],
		];
	}

	/**
	 * @dataProvider runner_classes_provider
	 */
	public function test_revert_theme__deletes_installed_theme_when_user_can_switch_and_delete( $runner_class ) {
		// Arrange
		$this->act_as_user_with_caps( [ 'switch_themes', 'delete_themes' ] );
		$runner = $this->create_runner( $runner_class );
		$runner->expects( $this->once() )->method( 'delete_theme' )->with( self::INSTALLED_THEME_SLUG );

		// Act
		$this->revert_theme( $runner, $this->existing_previous_theme_data() );
	}

	/**
	 * @dataProvider runner_classes_provider
	 */
	public function test_revert_theme__keeps_installed_theme_when_user_cannot_delete( $runner_class ) {
		// Arrange
		$this->act_as_user_with_caps( [ 'switch_themes' ] );
		$runner = $this->create_runner( $runner_class );
		$runner->expects( $this->never() )->method( 'delete_theme' );

		// Act
		$this->revert_theme( $runner, $this->existing_previous_theme_data() );
	}

	/**
	 * @dataProvider runner_classes_provider
	 */
	public function test_revert_theme__keeps_installed_theme_when_previous_theme_was_not_restored( $runner_class ) {
		// Arrange
		$this->act_as_user_with_caps( [ 'switch_themes', 'delete_themes' ] );
		$runner = $this->create_runner( $runner_class );
		$runner->expects( $this->never() )->method( 'delete_theme' );
		$runner->expects( $this->never() )->method( 'get_theme_upgrader' );

		// Act
		$this->revert_theme( $runner, [
			'slug' => self::MISSING_PREVIOUS_THEME_SLUG,
			'version' => '1.0.0',
		] );
	}

	private function act_as_user_with_caps( array $caps ) {
		$user = $this->factory()->user->create_and_get( [ 'role' => 'editor' ] );

		foreach ( $caps as $cap ) {
			$user->add_cap( $cap );
		}

		wp_set_current_user( $user->ID );

		if ( is_multisite() && in_array( 'delete_themes', $caps, true ) ) {
			grant_super_admin( $user->ID );
		}
	}

	private function create_runner( string $runner_class ) {
		return $this->getMockBuilder( $runner_class )
			->onlyMethods( [ 'delete_theme', 'get_theme_upgrader' ] )
			->getMock();
	}

	private function existing_previous_theme_data(): array {
		return [
			'slug' => wp_get_theme()->get_stylesheet(),
			'version' => wp_get_theme()->get( 'Version' ),
		];
	}

	private function revert_theme( $runner, array $previous_active_theme ) {
		$data = [
			'runners' => [
				$runner::get_name() => [
					'installed_theme' => self::INSTALLED_THEME_SLUG,
					'activated_theme' => null,
					'previous_active_theme' => $previous_active_theme,
				],
			],
		];

		$method = new \ReflectionMethod( $runner, 'revert_theme' );
		$method->setAccessible( true );
		$method->invoke( $runner, $data );
	}
}
