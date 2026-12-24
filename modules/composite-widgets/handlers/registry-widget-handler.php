<?php

namespace Elementor\Modules\CompositeWidgets\Handlers;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy renders while its widget is registered, and is hidden once it isn't (its provider was removed).
 */
class Registry_Widget_Handler implements Widget_Handler {
	/** @var callable(): array<string, array> Definitions by id. */
	private $get_definitions;

	public function __construct( callable $get_definitions ) {
		$this->get_definitions = $get_definitions;
	}

	public function should_render( array $element_data ): bool {
		$marker = Widget_Markers::sanitize_widget( $element_data[ Widget_Markers::WIDGET_KEY ] ?? null );

		return ! empty( $marker ) && isset( ( $this->get_definitions )()[ $marker['id'] ] );
	}

	public function get_missing_error( string $widget_id ): ?\WP_Error {
		return null;
	}
}
