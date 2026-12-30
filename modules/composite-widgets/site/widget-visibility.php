<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A widget copy its group's handler won't render is skipped, the same way Pro's display conditions hide an
 * element: the copy stays in the page data, and neither it nor its children are rendered. Once the handler
 * renders it again (its provider is back), the copy shows again.
 */
class Widget_Visibility {
	/** @var callable(): Widget_Handlers */
	private $get_handlers;

	/** @var string[] */
	private array $hidden_element_ids = [];

	public function __construct( callable $get_handlers ) {
		$this->get_handlers = $get_handlers;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->before_render( $element ) );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->after_render( $element ) );
	}

	private function before_render( Element_Base $element ): void {
		if ( ! $this->should_hide( $element ) ) {
			return;
		}

		add_filter( 'elementor/element/get_child_type', '__return_false' );
		add_filter( $this->get_should_render_hook( $element ), '__return_false' );

		$this->hidden_element_ids[] = $element->get_id();
	}

	private function after_render( Element_Base $element ): void {
		$index = array_search( $element->get_id(), $this->hidden_element_ids, true );

		if ( false === $index ) {
			return;
		}

		remove_filter( 'elementor/element/get_child_type', '__return_false' );
		remove_filter( $this->get_should_render_hook( $element ), '__return_false' );

		unset( $this->hidden_element_ids[ $index ] );
	}

	/**
	 * Most elements aren't widget roots, so the handlers are built only for one.
	 */
	private function should_hide( Element_Base $element ): bool {
		$data = $element->get_data();
		$marker = Widget_Markers::sanitize_widget( $data[ Widget_Markers::WIDGET_KEY ] ?? null );

		return ! empty( $marker )
			&& ! ( $this->get_handlers )()->for_id( $marker['id'] )->should_render( $data );
	}

	private function get_should_render_hook( Element_Base $element ): string {
		return 'elementor/frontend/' . $element->get_type() . '/should_render';
	}
}
