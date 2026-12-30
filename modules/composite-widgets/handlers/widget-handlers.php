<?php

namespace Elementor\Modules\CompositeWidgets\Handlers;

use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Handlers {
	/** @var array<string, Widget_Handler> */
	private array $handlers = [];

	private Widget_Handler $fallback;

	public function __construct( Widget_Handler $fallback ) {
		$this->fallback = $fallback;
	}

	public function register( string $group, Widget_Handler $handler ): void {
		$this->handlers[ $group ] = $handler;
	}

	public function for_id( string $widget_id ): Widget_Handler {
		return $this->handlers[ Widget_Definition::get_group( $widget_id ) ] ?? $this->fallback;
	}
}
