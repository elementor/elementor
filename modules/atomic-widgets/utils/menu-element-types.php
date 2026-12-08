<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Element type names of the atomic Menu. Kept free of parent classes so the Menu guards can reference them
 * without loading the element classes.
 */
class Menu_Element_Types {

	const MENU = 'e-menu';
	const ITEMS = 'e-menu-items';
	const ENTRY = 'e-menu-entry';
	const ITEM = 'e-menu-item';
	const TOGGLE = 'e-menu-toggle';
	const TOGGLE_CLOSED = 'e-menu-toggle-closed';
	const TOGGLE_OPEN = 'e-menu-toggle-open';
	const SUBMENU_TRIGGER = 'e-menu-submenu-trigger';
	const SUBMENU = 'e-menu-submenu';
}
