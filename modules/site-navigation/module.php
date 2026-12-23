<?php

namespace Elementor\Modules\SiteNavigation;

use Elementor\Core\Base\Module as Module_Base;
use Elementor\Modules\SiteNavigation\Data\Controller;
use Elementor\Modules\SiteNavigation\Rest_Fields\Post_User_Can;
use Elementor\Plugin;
use Elementor\Utils;


if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends Module_Base {
	const PACKAGES = [
		'editor-site-navigation',
	];
	/**
	 * Initialize the Site navigation module.
	 *
	 * @return void
	 */
	public function __construct() {
		Plugin::$instance->data_manager_v2->register_controller( new Controller() );

		add_filter( 'elementor/editor/v2/packages', fn( $packages ) => $this->add_packages( $packages ) );

		add_filter( 'elementor/editor/v2/scripts/env', function( $env ) {
			$env['@elementor/editor-site-navigation'] = [
				'can_access_site_content_panel' => self::can_access_site_content_panel(),
			];

			return $env;
		} );

		$this->register_rest_fields();
	}

	/**
	 * Retrieve the module name.
	 *
	 * @return string
	 */
	public function get_name() {
		return 'site-navigation';
	}

	private function register_rest_fields() {
		add_action( 'rest_api_init', function(): void {
			( new Post_User_Can() )->register_rest_field();
		} );
	}

	private function add_packages( $packages ) {
		return array_merge( $packages, self::PACKAGES );
	}

	public static function can_access_site_content_panel(): bool {
		return current_user_can( 'edit_pages' ) || current_user_can( 'edit_posts' );
	}
}
