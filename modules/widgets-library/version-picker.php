<?php

namespace Elementor\Modules\WidgetsLibrary;

use Elementor\Core\Utils\Version;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Version_Picker {
	private string $core_version;
	private ?string $pro_version;

	/**
	 * @param string      $core_version
	 * @param string|null $pro_version  Null on a site without Pro, where only the Core minimum counts.
	 */
	public function __construct( string $core_version, ?string $pro_version ) {
		$this->core_version = $core_version;
		$this->pro_version = $pro_version;
	}

	public function pick( array $versions ): ?array {
		$supported = array_filter( $versions, fn ( array $version ) => $this->is_supported( $version ) );

		usort( $supported, fn ( array $a, array $b ) => version_compare( $b['version'], $a['version'] ) );

		return $supported[0] ?? null;
	}

	public function get_required_version( array $versions ): ?string {
		$required_versions = array_map( fn ( array $version ) => $this->get_highest_minimum( $version ), $versions );

		usort( $required_versions, 'version_compare' );

		return $required_versions[0] ?? null;
	}

	private function is_supported( array $version ): bool {
		if ( ! $this->meets_minimum( $this->core_version, $version['minimum_core_version'] ) ) {
			return false;
		}

		return null === $this->pro_version || $this->meets_minimum( $this->pro_version, $version['minimum_pro_version'] );
	}

	/**
	 * Compared up to the patch, so a prerelease or nightly site counts as the version it builds.
	 */
	private function meets_minimum( string $site_version, string $minimum_version ): bool {
		return Version::create_from_string( $site_version, false )->compare( '>=', $minimum_version, Version::PART_PATCH );
	}

	private function get_highest_minimum( array $version ): string {
		if ( null === $this->pro_version ) {
			return $version['minimum_core_version'];
		}

		return version_compare( $version['minimum_core_version'], $version['minimum_pro_version'], '>=' )
			? $version['minimum_core_version']
			: $version['minimum_pro_version'];
	}
}
