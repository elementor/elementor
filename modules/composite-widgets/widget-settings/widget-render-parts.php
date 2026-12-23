<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Core_Widgets;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Names the parts of widgets with frontend handlers in the markup, so a handler finds them without relying on
 * style classes, which a part without styles doesn't have. Indexed on the root's `before_render`, like
 * `Widget_Render_Classes`, since a part doesn't know its widget.
 */
class Widget_Render_Parts {
	const FILTER = 'elementor/atomic-widgets/render/handler-part';

	private Core_Widgets $core_widgets;

	/** @var array<string, array<string, string>> Root element id => part names by element id. */
	private array $parts_by_root_id = [];

	public function __construct( Core_Widgets $core_widgets ) {
		$this->core_widgets = $core_widgets;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->index_root( $element ) );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->release_root( $element ) );
		add_filter( self::FILTER, fn ( $part, $element ) => $this->get_part( $part, $element ), 10, 2 );
	}

	private function index_root( Element_Base $element ): void {
		$data = $element->get_data();
		$marker = Widget_Markers::sanitize_widget( $data[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( empty( $marker ) || ! $this->core_widgets->has_frontend_handlers( $marker['id'] ) ) {
			return;
		}

		$parts = [];

		Template_Parts::walk( $data, function ( array &$part_element, string $part ) use ( &$parts ) {
			if ( is_string( $part_element['id'] ?? null ) ) {
				$parts[ $part_element['id'] ] = Widget_Markers::sanitize_part( $part );
			}
		} );

		$this->parts_by_root_id[ $element->get_id() ] = $parts;
	}

	private function release_root( Element_Base $element ): void {
		unset( $this->parts_by_root_id[ $element->get_id() ] );
	}

	private function get_part( $part, $element ) {
		if ( ! $element instanceof Element_Base ) {
			return $part;
		}

		foreach ( $this->parts_by_root_id as $parts ) {
			if ( isset( $parts[ $element->get_id() ] ) ) {
				return $parts[ $element->get_id() ];
			}
		}

		return $part;
	}
}
