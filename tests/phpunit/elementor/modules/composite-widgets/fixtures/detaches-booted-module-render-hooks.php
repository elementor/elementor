<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

trait Detaches_Booted_Module_Render_Hooks {
	/**
	 * The module booted with the plugin only knows the production definitions, so its visibility hooks would hide
	 * the widgets a test registers for itself.
	 */
	private function detach_booted_module_render_hooks(): void {
		remove_all_actions( 'elementor/frontend/before_render' );
		remove_all_actions( 'elementor/frontend/after_render' );
	}
}
