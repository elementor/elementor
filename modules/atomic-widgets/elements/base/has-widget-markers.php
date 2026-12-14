<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Logger\Logger;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * @mixin Element_Base
 */
trait Has_Widget_Markers {
	private function add_widget_markers( array &$raw_data ): void {
		$widget = Widget_Markers::sanitize_widget( $this->get_data( Widget_Markers::WIDGET_KEY ) );
		$part = Widget_Markers::sanitize_part( $this->get_data( Widget_Markers::PART_KEY ) );
		$is_slot = Widget_Markers::sanitize_slot( $this->get_data( Widget_Markers::SLOT_KEY ) );

		if ( ! empty( $widget ) ) {
			$raw_data[ Widget_Markers::WIDGET_KEY ] = $widget;
		}

		if ( '' !== $part ) {
			$raw_data[ Widget_Markers::PART_KEY ] = $part;
		}

		if ( '' !== $part && $is_slot ) {
			$raw_data[ Widget_Markers::SLOT_KEY ] = true;
		}
	}

	private function log_widget_keys_over_limits( array $data ): void {
		if ( ! isset( $data[ Widget_Markers::WIDGET_KEY ] ) ) {
			return;
		}

		$keys = Widget_Markers::get_unknown_keys_over_limits( $this->get_data( Widget_Markers::WIDGET_KEY ) );

		if ( empty( $keys ) ) {
			return;
		}

		Logger::warning( 'Widget marker keys over the size or depth limit were dropped on save', [
			'element_id' => $this->get_id(),
			'widget_id' => $data[ Widget_Markers::WIDGET_KEY ]['id'],
			'keys' => $keys,
			'max_depth' => Widget_Markers::MAX_STRUCTURE_DEPTH,
			'max_bytes' => Widget_Markers::MAX_STRUCTURE_BYTES,
		] );
	}

	private function remove_lock_from_part( array &$data ): void {
		if ( '' !== Widget_Markers::sanitize_part( $data[ Widget_Markers::PART_KEY ] ?? null ) ) {
			unset( $data[ Widget_Markers::LOCKED_KEY ] );
		}
	}
}
