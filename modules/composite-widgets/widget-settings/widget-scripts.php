<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Loads a native widget's frontend handlers the way atomic elements' are loaded: registered with the frontend
 * scripts, and enqueued by each rendered copy (`print_element()` enqueues the element's script depends). The
 * editor preview loads them all, since copies dropped there render in the browser, not in PHP.
 */
class Widget_Scripts {
	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/after_register_scripts', fn () => $this->register_scripts() );
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->add_root_script_depends( $element ) );
		add_action( 'elementor/preview/enqueue_scripts', fn () => $this->enqueue_all_scripts() );
	}

	public function register_scripts(): void {
		foreach ( $this->native_widgets->get_classes_with_frontend_handlers() as $class ) {
			$class::register_frontend_handlers();
		}
	}

	public function add_root_script_depends( $element ): void {
		if ( ! $element instanceof Element_Base ) {
			return;
		}

		$marker = $element->get_data( Widget_Markers::WIDGET_KEY );
		$class = is_string( $marker['id'] ?? null ) ? $this->native_widgets->get_class( $marker['id'] ) : null;

		if ( ! $class || ! is_subclass_of( $class, Has_Frontend_Handlers::class ) ) {
			return;
		}

		foreach ( $class::get_script_depends() as $handle ) {
			$element->add_script_depends( $handle );
		}
	}

	public function enqueue_all_scripts(): void {
		foreach ( $this->native_widgets->get_classes_with_frontend_handlers() as $class ) {
			foreach ( $class::get_script_depends() as $handle ) {
				wp_enqueue_script( $handle );
			}
		}
	}
}
