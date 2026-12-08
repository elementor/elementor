<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

trait Has_Template_Part {
	protected string $part = '';

	public function part( string $part ) {
		$this->part = $part;
		return $this;
	}

	private function add_part( array $element_data ): array {
		if ( '' !== $this->part ) {
			$element_data[ Widget_Markers::PART_KEY ] = $this->part;
		}

		return $element_data;
	}
}
