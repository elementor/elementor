<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Cache;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Changes whenever the registered definitions may have changed, without building the registry: Core's version
 * (it ships the bundled migrations the definitions go through), and what providers add through the filter.
 */
class Definitions_Revision {
	/**
	 * Providers add a value that changes with their definitions, for example their plugin version, or anything
	 * that decides what they register. Without it, their changes reach the frontend on `clear_cache` or a plugin update.
	 */
	const FILTER = 'elementor/composite-widgets/definitions/revision';

	public static function get(): string {
		$parts = apply_filters( self::FILTER, [
			'elementor' => ELEMENTOR_VERSION,
		] );

		return md5( wp_json_encode( $parts ) );
	}
}
