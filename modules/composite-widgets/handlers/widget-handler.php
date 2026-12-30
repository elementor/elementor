<?php

namespace Elementor\Modules\CompositeWidgets\Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Decides what happens to the copies of the widgets in one id group. Core never asks whether a widget belongs
 * to a plugin: every widget root is dispatched to the handler of its group, and the plugin that owns the group
 * can replace that handler.
 */
interface Widget_Handler {
	public function should_render( array $element_data ): bool;

	/**
	 * Why a copy of a widget with no registered definition can't be added (MCP), or null to report it as unknown.
	 */
	public function get_missing_error( string $widget_id ): ?\WP_Error;
}
