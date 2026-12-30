<?php

namespace Elementor\Modules\CompositeWidgets\Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A native widget that changes how its copies render, through WordPress hooks. Unlike scripts, which are registered
 * only when `wp_enqueue_scripts` runs, these also apply to renders without it, such as REST responses and feeds.
 */
interface Has_Render_Hooks {
	public static function register_render_hooks(): void;
}
