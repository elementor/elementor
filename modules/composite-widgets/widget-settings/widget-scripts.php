<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Core_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Loads a Core widget's frontend handlers the way atomic elements' are loaded: registered with the frontend
 * scripts, and enqueued by each rendered copy (`print_element()` enqueues the element's script depends). The
 * editor preview loads them all, since copies dropped there render in the browser, not in PHP.
 */
class Widget_Scripts {
	private Core_Widgets $core_widgets;

	public function __construct( Core_Widgets $core_widgets ) {
		$this->core_widgets = $core_widgets;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/after_register_scripts', fn () => $this->core_widgets->register_frontend_handlers() );
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->add_root_script_depends( $element ) );
		add_action( 'elementor/preview/enqueue_scripts', fn () => $this->enqueue_all_scripts() );
	}

	public function add_root_script_depends( $element ): void {
		if ( ! $element instanceof Element_Base ) {
			return;
		}

		$marker = Widget_Markers::sanitize_widget( $element->get_data( Widget_Markers::WIDGET_KEY ) );

		if ( empty( $marker ) ) {
			return;
		}

		foreach ( $this->core_widgets->get_script_depends( $marker['id'] ) as $handle ) {
			$element->add_script_depends( $handle );
		}
	}

	public function enqueue_all_scripts(): void {
		foreach ( $this->core_widgets->get_all_script_depends() as $handle ) {
			wp_enqueue_script( $handle );
		}
	}
}
