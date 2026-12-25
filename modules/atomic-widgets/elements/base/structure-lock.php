<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A locked container hides its children in the editor. The lock is editor-only: it never blocks data edits.
 */
class Structure_Lock {
	const KEY = 'structure_locked';

	public static function sanitize( $value ): bool {
		return true === $value;
	}
}
