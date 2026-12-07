<?php

namespace Elementor\Modules\CompositeWidgets\Mcp\Preview;

use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Stands in for the styles manager on `elementor/atomic-widgets/styles/register`, so a preview gets the
 * same style layers as the frontend without writing or enqueueing CSS files.
 */
class Styles_Collector extends Atomic_Styles_Manager {
	/** @var array<string, callable> Style key => style definitions getter, in registration order. */
	private array $style_getters = [];

	public function register( array $path, callable $get_style_defs ) {
		$this->style_getters[ implode( '-', $path ) ] = $get_style_defs;
	}

	/**
	 * @return callable[]
	 */
	public function get_style_getters(): array {
		return array_values( $this->style_getters );
	}
}
