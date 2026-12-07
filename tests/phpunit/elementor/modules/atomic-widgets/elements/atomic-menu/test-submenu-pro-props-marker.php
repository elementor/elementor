<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Elements\AtomicMenu;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Entry\Atomic_Menu_Entry;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Submenu_Promotion\Atomic_Menu_Submenu_Promotion;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Submenu_Trigger_Promotion\Atomic_Menu_Submenu_Trigger_Promotion;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Submenu_Pro_Props_Marker extends TestCase {

	public function test_entry_submenu_prop_is_marked_pro_only() {
		// Act
		$prop = Atomic_Menu_Entry::get_props_schema()['submenu'];

		// Assert
		$this->assertTrue( $prop->get_meta_item( 'pro' ) );
	}

	public function test_submenu_placeholder_settings_are_marked_pro_only() {
		// Act
		$schema = Atomic_Menu_Submenu_Promotion::get_props_schema();

		// Assert
		$this->assertTrue( $schema['position-relative-to']->get_meta_item( 'pro' ) );
		$this->assertTrue( $schema['horizontal-alignment']->get_meta_item( 'pro' ) );
	}

	public function test_trigger_placeholder_settings_are_marked_pro_only() {
		// Act
		$schema = Atomic_Menu_Submenu_Trigger_Promotion::get_props_schema();

		// Assert
		foreach ( [ 'show-indicator', 'closed-angle', 'open-angle', 'label-open', 'label-close' ] as $key ) {
			$this->assertTrue( $schema[ $key ]->get_meta_item( 'pro' ), $key );
		}
	}
}
