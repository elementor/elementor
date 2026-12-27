<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

interface Element_Mapper {
	/**
	 * The legacy `widgetType`, or `elType` for non-widgets (`container`).
	 */
	public function get_legacy_type(): string;

	/**
	 * @param array $node     The legacy element, children not converted.
	 * @param array $children The element's children, already converted.
	 *
	 * @return array[]|null The atomic nodes that replace the element (one or more), or null to keep it as it is.
	 */
	public function map( array $node, array $children, Conversion_Context $context ): ?array;
}
