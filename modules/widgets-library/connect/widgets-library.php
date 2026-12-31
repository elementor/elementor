<?php

namespace Elementor\Modules\WidgetsLibrary\Connect;

use Elementor\Core\Common\Modules\Connect\Apps\Library;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widgets_Library extends Library {
	public function get_title() {
		return esc_html__( 'Widgets Library', 'elementor' );
	}

	protected function get_slug() {
		return 'widgets-library';
	}

	/**
	 * @return array|\WP_Error
	 */
	public function download_link( string $id, string $version ) {
		$endpoint = sprintf( '%s/%s/download-link', rawurlencode( $id ), rawurlencode( $version ) );

		return $this->http_request( 'GET', $endpoint, [], [
			'return_type' => static::HTTP_RETURN_TYPE_ARRAY,
		] );
	}

	protected function init() {
		// Remove parent init actions.
	}
}
