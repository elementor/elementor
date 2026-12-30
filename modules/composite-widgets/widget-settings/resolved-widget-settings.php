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
 * The settings of the widget copies that are being rendered, resolved once each, so a dynamic tag doesn't run again
 * for every reader. They are released after the render: the same copy can render again with other values, in a loop.
 */
class Resolved_Widget_Settings {
	const START_PRIORITY = 5;
	const RELEASE_PRIORITY = 20;

	private Native_Widgets $native_widgets;

	/** @var array<string, array|null> Root element id => its resolved settings, null until they're read. */
	private array $rendering = [];

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->start( $element ), self::START_PRIORITY );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->release( $element ), self::RELEASE_PRIORITY );
	}

	public function get( string $root_id, array $widget_marker ): array {
		if ( isset( $this->rendering[ $root_id ] ) ) {
			return $this->rendering[ $root_id ];
		}

		$settings = Render_Props_Resolver::for_settings()->resolve(
			$this->native_widgets->get_settings_schema( $widget_marker['id'] ),
			$widget_marker[ Widget_Markers::CONFIG_KEY ] ?? []
		);

		if ( array_key_exists( $root_id, $this->rendering ) ) {
			$this->rendering[ $root_id ] = $settings;
		}

		return $settings;
	}

	private function start( Element_Base $element ): void {
		if ( ! empty( Widget_Markers::sanitize_widget( $element->get_data( Widget_Markers::WIDGET_KEY ) ) ) ) {
			$this->rendering[ $element->get_id() ] = null;
		}
	}

	private function release( Element_Base $element ): void {
		unset( $this->rendering[ $element->get_id() ] );
	}
}
