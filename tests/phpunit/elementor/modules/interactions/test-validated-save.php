<?php

namespace Elementor\Testing\Modules\Interactions;

use Elementor\Modules\Interactions\Validated_Save;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Validated_Save extends TestCase {
	const VALUE = '[{"id":"el-1"}]';
	const OTHER_VALUE = '[{"id":"el-2"}]';

	public function test_is_validated__false_by_default() {
		// Assert.
		$this->assertFalse( Validated_Save::is_validated( self::VALUE ) );
	}

	public function test_run__validates_only_the_given_value_inside_callback() {
		// Act.
		$results = Validated_Save::run( self::VALUE, fn() => [
			Validated_Save::is_validated( self::VALUE ),
			Validated_Save::is_validated( self::OTHER_VALUE ),
		] );

		// Assert.
		$this->assertSame( [ true, false ], $results );
		$this->assertFalse( Validated_Save::is_validated( self::VALUE ) );
	}

	public function test_run__resets_on_exception() {
		// Act.
		try {
			Validated_Save::run( self::VALUE, function () {
				throw new \RuntimeException( 'boom' );
			} );
		} catch ( \RuntimeException $e ) {
			// Expected.
		}

		// Assert.
		$this->assertFalse( Validated_Save::is_validated( self::VALUE ) );
	}

	public function test_run_if_marked__validates_only_when_marked() {
		// Arrange.
		$document_id = 42;
		$is_validated = fn() => Validated_Save::is_validated( self::VALUE );
		Validated_Save::mark( $document_id );

		// Act.
		$validated_first = Validated_Save::run_if_marked( $document_id, self::VALUE, $is_validated );
		$validated_second = Validated_Save::run_if_marked( $document_id, self::VALUE, $is_validated );

		// Assert.
		$this->assertTrue( $validated_first );
		$this->assertFalse( $validated_second );
	}
}
