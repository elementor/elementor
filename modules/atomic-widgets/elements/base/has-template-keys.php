<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keys read only by composite widget templates (`part` names an atom, `slot` marks a container users can fill,
 * `removed` leaves a part out of new widgets, `interactions` holds plain items resolved by the composite definitions
 * registry). Default children of
 * regular atomic elements don't pass through that registry, so they must not call these.
 */
trait Has_Template_Keys {
	protected string $part = '';
	protected bool $is_slot = false;
	protected bool $is_removed = false;
	protected array $interactions = [];

	public function part( string $part ) {
		$this->part = $part;
		return $this;
	}

	/**
	 * Lets users add any element inside. Only for containers that are a named part, below the root.
	 */
	public function slot() {
		$this->is_slot = true;
		return $this;
	}

	/**
	 * New widgets start without this part, and its removable field adds it back. Only for a named part below the
	 * root that a field can remove.
	 */
	public function removed() {
		$this->is_removed = true;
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

		if ( $this->is_slot ) {
			$element_data[ Widget_Markers::SLOT_KEY ] = true;
		}

		if ( $this->is_removed ) {
			$element_data[ Widget_Markers::REMOVED_KEY ] = true;
		}

		if ( ! empty( $this->interactions ) ) {
			$element_data['interactions'] = $this->interactions;
		}

		return $element_data;
	}
}
