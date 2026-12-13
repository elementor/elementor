<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

trait Has_Template_Interactions {
	protected array $interactions = [];

	/**
	 * @param array $interactions Plain interaction items, the shape `elementor://interactions/schema` describes.
	 */
	public function interactions( array $interactions ) {
		$this->interactions = $interactions;
		return $this;
	}

	private function add_interactions( array $element_data ): array {
		if ( ! empty( $this->interactions ) ) {
			$element_data['interactions'] = $this->interactions;
		}

		return $element_data;
	}
}
