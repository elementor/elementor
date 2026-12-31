<?php

namespace Elementor\Modules\Agents\Classes;

use Elementor\Modules\Agents\Components\Discovery\Link_Headers;
use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;
use Elementor\Modules\Agents\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Edge_Purge_Urls {

	const LLMS_FULL_FILENAME = 'llms-full.txt';

	const ROBOTS_FILENAME = 'robots.txt';

	private Well_Known_Router $well_known_router;

	public function __construct( Well_Known_Router $well_known_router ) {
		$this->well_known_router = $well_known_router;
	}

	/**
	 * @param string[] $extra_urls Absolute URLs to include alongside the site-wide set.
	 * @return string[]
	 */
	public function get_urls( array $extra_urls = [] ): array {
		$paths = array_merge(
			[
				Module::LLMS_FILENAME,
				self::LLMS_FULL_FILENAME,
				self::ROBOTS_FILENAME,
				Openapi_Spec::ENDPOINT_SLUG,
				ltrim( Link_Headers::HOMEPAGE_MARKDOWN_PATH, '/' ),
			],
			$this->get_well_known_paths()
		);

		$urls = array_map( static fn( string $path ) => home_url( '/' . $path ), $paths );

		return array_values( array_unique( array_filter( array_merge( $urls, $extra_urls ) ) ) );
	}

	private function get_well_known_paths(): array {
		$prefix = ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' );
		$slugs  = array_keys( $this->well_known_router->get_all_endpoints() );

		foreach ( $this->well_known_router->get_all_endpoints() as $endpoint ) {
			foreach ( $endpoint->get_legacy_redirect_slugs() as $legacy_slug ) {
				$slugs[] = $legacy_slug;
			}
		}

		$slugs = array_values( array_unique( $slugs ) );

		return array_map(
			static fn( string $slug ) => $prefix . $slug,
			$slugs
		);
	}
}
