<?php

namespace Elementor\Modules\WidgetsLibrary;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Consent {
	const META_KEY = 'elementor_widgets_library_consent';

	/**
	 * Raise it when the consent text changes, so users are asked again.
	 */
	const VERSION = 1;

	public function is_given(): bool {
		$consent = get_user_meta( get_current_user_id(), self::META_KEY, true );

		return is_array( $consent ) && (int) ( $consent['version'] ?? 0 ) >= self::VERSION;
	}

	public function give(): void {
		update_user_meta( get_current_user_id(), self::META_KEY, [
			'version' => self::VERSION,
			'timestamp' => time(),
		] );
	}
}
