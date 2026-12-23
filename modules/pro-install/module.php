<?php
namespace Elementor\Modules\ProInstall;

use Elementor\Core\Common\Modules\Connect\Apps\Library;
use Elementor\Core\Base\Module as BaseModule;
use Elementor\Plugin;
use Elementor\Utils;
use Elementor\Modules\EditorOne\Classes\Menu_Data_Provider;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {

	public function get_name() {
		return 'pro-install';
	}

	public static function is_active() {
		return ! Utils::has_pro() && current_user_can( 'manage_options' );
	}

	public function __construct() {
		parent::__construct();

		add_action( 'elementor/editor-one/menu/excluded_level3_slugs', function ( array $excluded_slugs ): array {
			$excluded_slugs[] = 'elementor-connect';
			return $excluded_slugs;
		} );

		add_action( 'elementor/editor-one/menu/register', function( Menu_Data_Provider $menu_data_provider ): void {
			$menu_data_provider->register_menu(
				new Editor_One_Connect_Account_Menu_Item(
					$this->get_connect_app(),
					$this->get_pro_install_page_assets()
				)
			);
		} );
	}

	private function get_connect_app(): Library {
		return Plugin::$instance->common->get_component( 'connect' )->get_app( 'library' );
	}

	private function get_pro_install_page_assets(): array {
		return [
			'elementor-pro-install-events',
			$this->get_js_assets_url( 'pro-install-events' ),
			[ 'elementor-common' ],
			ELEMENTOR_VERSION,
			true,
		];
	}
}
