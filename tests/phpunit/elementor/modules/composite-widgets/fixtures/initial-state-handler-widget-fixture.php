<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/initial-state-widget-fixture.php';

/**
 * Its handler reads the setting that its initial state uses too.
 */
class Initial_State_Handler_Widget_Fixture extends Initial_State_Widget_Fixture implements Has_Frontend_Handlers {
	public static function register_frontend_handlers(): void {}

	public static function get_script_depends(): array {
		return [];
	}
}
