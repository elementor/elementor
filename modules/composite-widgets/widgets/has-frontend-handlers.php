<?php

namespace Elementor\Modules\CompositeWidgets\Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A native widget with behavior, the counterpart of an atomic element's `register_frontend_handlers()` and
 * `get_script_depends()`. Its handlers attach with `registerBySelector( '[data-e-widget="<id>"]' )` and read
 * the widget's settings from the `settings` argument.
 */
interface Has_Frontend_Handlers {
	public static function register_frontend_handlers(): void;

	/**
	 * @return string[] Script handles a rendered copy needs.
	 */
	public static function get_script_depends(): array;
}
