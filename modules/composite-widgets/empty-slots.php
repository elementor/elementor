<?php

namespace Elementor\Modules\CompositeWidgets;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Elements\Div_Block\Div_Block;
use Elementor\Modules\AtomicWidgets\Elements\Flexbox\Flexbox;
use Elementor\Modules\AtomicWidgets\Elements\Grid\Grid;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Leaves a widget's empty slots out of the page: an empty container still takes the gap around it. The editor canvas
 * renders on its own, so the slots stay there as drop areas.
 */
class Empty_Slots {
	public function register_hooks(): void {
		foreach ( [ Div_Block::get_element_type(), Flexbox::get_element_type(), Grid::get_element_type() ] as $type ) {
			add_filter(
				"elementor/frontend/{$type}/should_render",
				fn ( $should_render, $element ) => $should_render && ! $this->is_empty( $element->get_data() ),
				10,
				2
			);
		}
	}

	/**
	 * A part that holds nothing but empty slots is empty too (a card's actions row, once its button is removed). A part
	 * without children isn't: it can be there for its look.
	 */
	private function is_empty( array $element ): bool {
		if ( '' === Widget_Markers::sanitize_part( $element[ Widget_Markers::PART_KEY ] ?? null ) ) {
			return false;
		}

		$children = $element['elements'] ?? [];

		if ( Widget_Markers::sanitize_slot( $element[ Widget_Markers::SLOT_KEY ] ?? null ) ) {
			return empty( $children );
		}

		if ( empty( $children ) || ! empty( $element[ Widget_Markers::WIDGET_KEY ] ) ) {
			return false;
		}

		foreach ( $children as $child ) {
			if ( ! $this->is_empty( $child ) ) {
				return false;
			}
		}

		return true;
	}
}
