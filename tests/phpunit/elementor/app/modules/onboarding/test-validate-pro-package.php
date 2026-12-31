<?php
namespace Elementor\Tests\Phpunit\Elementor\App\Modules\Onboarding;

use Elementor\App\Modules\Onboarding\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Validate_Pro_Package extends Elementor_Test_Base {

	private const REMOTE_SOURCE = '/tmp/upgrade/package';

	public function test_validate_pro_package__accepts_elementor_pro() {
		// Arrange
		$source = self::REMOTE_SOURCE . '/elementor-pro/';

		// Act
		$result = $this->validate( $source, 'Elementor Pro' );

		// Assert
		$this->assertSame( $source, $result );
	}

	/**
	 * @dataProvider invalid_packages
	 */
	public function test_validate_pro_package__rejects_other_packages( string $directory, string $plugin_name ) {
		// Act
		$result = $this->validate( self::REMOTE_SOURCE . $directory, $plugin_name );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'invalid_pro_package', $result->get_error_code() );
	}

	public function invalid_packages(): array {
		return [
			'other plugin' => [ '/akismet/', 'Akismet' ],
			'other plugin in the pro directory' => [ '/elementor-pro/', 'Akismet' ],
			'pro name in another directory' => [ '/not-pro/', 'Elementor Pro' ],
			'no plugin header' => [ '/elementor-pro/', '' ],
		];
	}

	public function test_validate_pro_package__keeps_previous_error() {
		// Arrange
		$error = new \WP_Error( 'incompatible_archive' );

		// Act
		$result = $this->validate( $error, '' );

		// Assert
		$this->assertSame( $error, $result );
	}

	private function validate( $source, string $plugin_name ) {
		$upgrader = (object) [ 'new_plugin_data' => [ 'Name' => $plugin_name ] ];

		return Module::validate_pro_package( $source, self::REMOTE_SOURCE, $upgrader );
	}
}
