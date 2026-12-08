<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Element_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * @mixin Element_Base
 */
trait Has_Structure_Lock {
	private function add_structure_lock( array &$raw_data ): void {
		if ( ! $this instanceof Atomic_Element_Base ) {
			return;
		}

		if ( Structure_Lock::sanitize( $this->get_data( Structure_Lock::KEY ) ) ) {
			$raw_data[ Structure_Lock::KEY ] = true;
		}
	}
}
