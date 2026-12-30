<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Names the parts of widgets with frontend handlers in the markup, so a handler finds them without relying on
 * style classes, which a part without styles doesn't have. Templates print the name as `data-e-part`.
 */
class Widget_Render_Parts {
	const SETTING_KEY = 'handler_part';

	private Native_Widgets $native_widgets;

	private Rendered_Widget_Parts $rendered_parts;

	public function __construct( Native_Widgets $native_widgets, Rendered_Widget_Parts $rendered_parts ) {
		$this->native_widgets = $native_widgets;
		$this->rendered_parts = $rendered_parts;
	}

	public function register_hooks(): void {
		add_filter( Widget_Render_Settings::FILTER, fn ( $settings, $element ) => $this->add_part( $settings, $element ), 10, 2 );
	}

	private function add_part( $settings, $element ) {
		if ( ! is_array( $settings ) || ! $element instanceof Element_Base ) {
			return $settings;
		}

		$found = $this->rendered_parts->find( $element->get_id() );
		$part = $found && $this->native_widgets->has_frontend_handlers( $found['widget_id'] )
			? Widget_Markers::sanitize_part( $found['part'] )
			: null;

		if ( $part ) {
			$settings[ self::SETTING_KEY ] = $part;
		}

		return $settings;
	}
}
