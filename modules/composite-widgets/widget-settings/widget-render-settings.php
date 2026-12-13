<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Core_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Gives a widget root its settings schema and stored values, for the widget's frontend handler; the root resolves
 * them like its own settings. Widgets without frontend handlers print nothing. The schema comes from the widget's
 * class, so a page doesn't build the definitions registry.
 */
class Widget_Render_Settings {
	const FILTER = 'elementor/atomic-widgets/render/handler-settings';

	private Core_Widgets $core_widgets;

	public function __construct( Core_Widgets $core_widgets ) {
		$this->core_widgets = $core_widgets;
	}

	public function register_hooks(): void {
		add_filter( self::FILTER, fn ( $handler_settings, $element ) => $this->get_handler_settings( $handler_settings, $element ), 10, 2 );
	}

	public function get_handler_settings( $handler_settings, $element ) {
		if ( ! $element instanceof Element_Base ) {
			return $handler_settings;
		}

		$marker = Widget_Markers::sanitize_widget( $element->get_data( Widget_Markers::WIDGET_KEY ) );

		if ( empty( $marker ) || ! $this->core_widgets->has_frontend_handlers( $marker['id'] ) ) {
			return $handler_settings;
		}

		$schema = $this->core_widgets->get_settings_schema( $marker['id'] );

		if ( empty( $schema ) ) {
			return $handler_settings;
		}

		return [
			'handler' => $marker['id'],
			'schema' => $schema,
			'props' => $marker[ Widget_Markers::CONFIG_KEY ] ?? [],
		];
	}
}
