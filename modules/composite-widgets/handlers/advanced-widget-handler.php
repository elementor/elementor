<?php

namespace Elementor\Modules\CompositeWidgets\Handlers;

use Elementor\Modules\CompositeWidgets\Mcp\Site_Widgets_Pro_Features_Discovery;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Stands in for Elementor Pro, which owns these groups and replaces this handler. Until it does, copies are
 * kept in the page data but not rendered; the editor shows a promotion in their place.
 */
class Advanced_Widget_Handler implements Widget_Handler {
	public function should_render( array $element_data ): bool {
		return false;
	}

	public function get_missing_error( string $widget_id ): ?\WP_Error {
		return Site_Widgets_Pro_Features_Discovery::for_add_to_page();
	}
}
