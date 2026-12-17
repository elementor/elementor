<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Submenu_Entitlement;
use Elementor\Modules\Mcp\Utils\Pro_Features_Discovery;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Menu_Submenu_Pro_Features_Discovery implements Widget_Pro_Features_Discovery {

	const PRO_FEATURE = 'menu-submenu';

	public static function supports_widget( string $widget_type ): bool {
		return in_array( $widget_type, self::get_widget_types(), true ) && Submenu_Entitlement::is_locked();
	}

	public static function for_widget(): \WP_Error {
		return Pro_Features_Discovery::error(
			self::PRO_FEATURE,
			__( 'Submenu creation is not available on this license, so no Submenu was added. What Pro gives the user: a Menu entry that opens a Submenu with rich content, like links, images and layouts.', 'elementor' ),
			__( 'Free path: keep the entry as a plain link, or list the sub-pages as separate entries of the Menu. Existing Submenus stay editable.', 'elementor' ),
			Submenu_Entitlement::UPGRADE_URL
		);
	}

	public static function get_widget_types(): array {
		return [ Atomic_Menu::ELEMENT_TYPE_SUBMENU, Atomic_Menu::ELEMENT_TYPE_SUBMENU_TRIGGER ];
	}
}
