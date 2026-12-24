<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Carousel_Builder;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Carousel_Builder extends TestCase {
	public function test_slides_per_view__falls_back_as_the_legacy_handler_does() {
		// Act.
		$values = Carousel_Builder::slides_per_view( [], 'slides_to_show', 3 );

		// Assert.
		$this->assertSame( [
			'desktop' => 3,
			'tablet' => 2,
			'mobile' => 1,
		], $values );
	}

	public function test_slides_per_view__keeps_one_slide_on_tablet_after_one_on_desktop() {
		// Act.
		$values = Carousel_Builder::slides_per_view( [ 'slides_to_show' => '1' ], 'slides_to_show', 3 );

		// Assert.
		$this->assertSame( 1, $values['tablet'] );
	}

	public function test_slides_per_view__uses_the_set_values() {
		// Act.
		$values = Carousel_Builder::slides_per_view( [
			'slides_to_show' => '6',
			'slides_to_show_tablet' => '4',
			'slides_to_show_mobile' => '2',
		], 'slides_to_show', 3 );

		// Assert.
		$this->assertSame( [
			'desktop' => 6,
			'tablet' => 4,
			'mobile' => 2,
		], $values );
	}

	public function test_cascade__inherits_from_the_wider_breakpoint_and_reads_sizes() {
		// Act.
		$values = Carousel_Builder::cascade( [
			'space_between' => [ 'size' => 30 ],
			'space_between_mobile' => [ 'size' => '' ],
		], 'space_between', 10 );

		// Assert.
		$this->assertSame( [
			'desktop' => 30,
			'tablet' => 30,
			'mobile' => 30,
		], $values );
	}

	public function test_cascade__uses_the_fallback_when_nothing_is_set() {
		// Act.
		$values = Carousel_Builder::cascade( [], 'slides_to_scroll', 1 );

		// Assert.
		$this->assertSame( [
			'desktop' => 1,
			'tablet' => 1,
			'mobile' => 1,
		], $values );
	}
}
