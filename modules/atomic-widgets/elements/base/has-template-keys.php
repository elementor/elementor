<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keys read only by composite widget templates (`part` names an atom, `interactions` holds plain items
 * resolved by the composite definitions registry). Default children of regular atomic elements don't pass
 * through that registry, so they must not call these.
 */
trait Has_Template_Keys {
	protected string $part = '';
	protected array $interactions = [];

	public function part( string $part ) {
		$this->part = $part;
		return $this;
	}

	/**
	 * @param array $interactions Plain interaction items, the shape `elementor://interactions/schema` describes.
	 */
	public function interactions( array $interactions ) {
		$this->interactions = $interactions;
		return $this;
	}

	private function add_template_keys( array $element_data ): array {
		if ( '' !== $this->part ) {
			$element_data[ Widget_Markers::PART_KEY ] = $this->part;
		}

		if ( ! empty( $this->interactions ) ) {
			$element_data['interactions'] = $this->interactions;
		}

		return $element_data;
	}
}
