<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Gives a widget root its settings schema and stored values to render; the root resolves them like its own
 * settings. The schema comes from the widget's class, so a page doesn't build the definitions registry.
 */
class Widget_Render_Settings {
	const FILTER = 'elementor/atomic-widgets/render/widget-settings';

	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_filter( self::FILTER, fn ( $widget_settings, $element ) => $this->get_widget_settings( $widget_settings, $element ), 10, 2 );
	}

	public function get_widget_settings( $widget_settings, $element ) {
		if ( ! $element instanceof Element_Base ) {
			return $widget_settings;
		}

		$marker = Widget_Markers::sanitize_widget( $element->get_data( Widget_Markers::WIDGET_KEY ) );
		$schema = empty( $marker ) ? [] : $this->native_widgets->get_settings_schema( $marker['id'] );

		if ( empty( $schema ) ) {
			return $widget_settings;
		}

		return [
			'id' => $marker['id'],
			'schema' => $schema,
			'props' => $marker[ Widget_Markers::CONFIG_KEY ] ?? [],
		];
	}
}
