<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropsResolver\Render_Props_Resolver;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Gives a widget root its handler and the widget's settings, resolved like the root's own settings. Templates print
 * them as `data-e-handler` and `data-e-settings`. Widgets without frontend handlers print nothing. The schema comes
 * from the widget's class, so a page doesn't build the definitions registry.
 */
class Widget_Render_Settings {
	const FILTER = 'elementor/atomic-widgets/render/settings';
	const SETTING_KEY = 'handler_settings';

	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_filter( self::FILTER, fn ( $settings, $element ) => $this->add_handler_settings( $settings, $element ), 10, 2 );
	}

	private function add_handler_settings( $settings, $element ) {
		if ( ! is_array( $settings ) || ! $element instanceof Element_Base ) {
			return $settings;
		}

		$marker = Widget_Markers::sanitize_widget( $element->get_data( Widget_Markers::WIDGET_KEY ) );

		if ( empty( $marker ) || ! $this->native_widgets->has_frontend_handlers( $marker['id'] ) ) {
			return $settings;
		}

		$settings[ self::SETTING_KEY ] = [
			'handler' => $marker['id'],
			'values' => Render_Props_Resolver::for_settings()->resolve(
				$this->native_widgets->get_settings_schema( $marker['id'] ),
				$marker[ Widget_Markers::CONFIG_KEY ] ?? []
			),
		];

		return $settings;
	}
}
