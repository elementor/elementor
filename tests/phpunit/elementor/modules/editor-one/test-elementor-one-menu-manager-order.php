<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\EditorOne;

use Elementor\Core\Admin\EditorOneMenu\Elementor_One_Menu_Manager;
use Elementor\Modules\EditorOne\Classes\Menu_Config;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Elementor_One_Menu_Manager_Order extends Elementor_Test_Base {

	public function menu_order_data_provider(): array {
		$home = Menu_Config::ELEMENTOR_HOME_MENU_SLUG;

		return [
			'between the woocommerce separator and woocommerce' => [
				[ 'index.php', 'separator-woocommerce', 'woocommerce', 'edit.php?post_type=product', $home ],
				[ 'index.php', 'separator-woocommerce', $home, 'woocommerce', 'edit.php?post_type=product' ],
			],
			'above woocommerce without its separator' => [
				[ 'index.php', 'woocommerce', $home ],
				[ 'index.php', $home, 'woocommerce' ],
			],
			'unchanged without woocommerce' => [
				[ 'index.php', 'themes.php', $home ],
				[ 'index.php', 'themes.php', $home ],
			],
		];
	}

	/**
	 * @dataProvider menu_order_data_provider
	 */
	public function test_place_elementor_above_woocommerce( array $menu_order, array $expected ) {
		// Arrange
		$menu_manager = new Elementor_One_Menu_Manager();

		// Act
		$result = $menu_manager->place_elementor_above_woocommerce( $menu_order );

		// Assert
		$this->assertSame( $expected, $result );
	}
}
