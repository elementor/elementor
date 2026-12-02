<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Cache;

use Elementor\Modules\CompositeWidgets\Site\Site_Widgets_Access_Controller;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Changes whenever the registered definitions may have changed, without building the registry: Core's version
 * (it ships the bundled migrations the definitions go through), the site widgets access (it decides whether site
 * definitions register), and what providers add through the filter.
 */
class Definitions_Revision {
	/**
	 * Providers add a value that changes with their definitions, for example their plugin version.
	 * Without it, their changes reach the frontend on `clear_cache` or a plugin update.
	 */
	const FILTER = 'elementor/composite-widgets/definitions/revision';

	public static function get(): string {
		$parts = apply_filters( self::FILTER, [
			'elementor' => ELEMENTOR_VERSION,
			'site_widgets_access' => Site_Widgets_Access_Controller::get_access(),
		] );

		return md5( wp_json_encode( $parts ) );
	}
}
