<?php

namespace Elementor\Testing\Modules\WidgetsLibrary;

use Elementor\Modules\WidgetsLibrary\Version_Picker;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Version_Picker extends TestCase {
	/**
	 * @dataProvider supported_site_provider
	 */
	public function test_pick__returns_the_newest_version_that_fits( string $core_version, ?string $pro_version, string $expected_version ) {
		// Arrange.
		$picker = new Version_Picker( $core_version, $pro_version );

		// Act.
		$picked = $picker->pick( $this->unordered_versions() );

		// Assert.
		$this->assertSame( $expected_version, $picked['version'] );
	}

	public function supported_site_provider(): array {
		return [
			'newest fits' => [ '4.10.0', '4.10.0', '10.0.0' ],
			'falls back to an older version' => [ '4.8.2', '4.8.0', '2.0.0' ],
			'core fits the newest but pro does not' => [ '4.10.0', '4.6.0', '1.0.1' ],
			'pro fits the newest but core does not' => [ '4.6.0', '4.10.0', '1.0.1' ],
			'no pro checks only core' => [ '4.10.0', null, '10.0.0' ],
			'a prerelease counts as the version it builds' => [ '4.8.0-beta1', '4.8.0-cloud2', '2.0.0' ],
			'a nightly counts as the version it builds' => [ '4.8.0-latest-1700000000', '4.8.0', '2.0.0' ],
		];
	}

	public function test_pick__returns_the_whole_version_entry() {
		// Arrange.
		$version = $this->version( '1.0.0', '4.6.0', '4.6.0' );

		// Act.
		$picked = ( new Version_Picker( '4.6.0', '4.6.0' ) )->pick( [ $version ] );

		// Assert.
		$this->assertSame( $version, $picked );
	}

	public function test_pick__returns_null_when_no_version_fits() {
		// Arrange.
		$picker = new Version_Picker( '4.5.0', '4.5.0' );

		// Act.
		$picked = $picker->pick( $this->unordered_versions() );

		// Assert.
		$this->assertNull( $picked );
	}

	/**
	 * @dataProvider required_version_provider
	 */
	public function test_get_required_version__is_the_lowest_that_makes_a_version_work( ?string $pro_version, array $minimums, string $expected ) {
		// Arrange.
		$picker = new Version_Picker( '4.5.0', $pro_version );
		$versions = array_map( fn ( array $minimum ) => $this->version( '1.0.0', $minimum[0], $minimum[1] ), $minimums );

		// Act.
		$required_version = $picker->get_required_version( $versions );

		// Assert.
		$this->assertSame( $expected, $required_version );
	}

	public function required_version_provider(): array {
		return [
			'lowest across versions' => [ '4.5.0', [ [ '4.10.0', '4.10.0' ], [ '4.6.0', '4.6.0' ], [ '4.8.0', '4.8.0' ] ], '4.6.0' ],
			'highest minimum inside each version' => [ '4.5.0', [ [ '4.6.0', '4.10.0' ], [ '4.9.0', '4.7.0' ] ], '4.9.0' ],
			'no pro ignores the pro minimum' => [ null, [ [ '4.6.0', '4.10.0' ], [ '4.9.0', '4.7.0' ] ], '4.6.0' ],
		];
	}

	private function unordered_versions(): array {
		return [
			$this->version( '2.0.0', '4.8.0', '4.8.0' ),
			$this->version( '10.0.0', '4.10.0', '4.10.0' ),
			$this->version( '1.0.1', '4.6.0', '4.6.0' ),
			$this->version( '1.0.0', '4.6.0', '4.6.0' ),
		];
	}

	private function version( string $version, string $minimum_core_version, string $minimum_pro_version ): array {
		return [
			'version' => $version,
			'minimum_core_version' => $minimum_core_version,
			'minimum_pro_version' => $minimum_pro_version,
			'file' => "pricing-card/$version.zip",
			'checksum' => 'sha256:abc',
		];
	}
}
