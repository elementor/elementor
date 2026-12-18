<?php

namespace Elementor\Testing\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Converters\Text_Align_Property_Converter;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Text_Align_Property_Converter extends TestCase {
	const ALIGN_ENUM = [ 'start', 'center', 'end', 'justify' ];

	/**
	 * @dataProvider values
	 */
	public function test_convert__maps_physical_keywords_to_logical( string $value, bool $is_rtl, ?string $expected ) {
		// Arrange.
		$converter = new Text_Align_Property_Converter( self::ALIGN_ENUM, $is_rtl );
		$context = new Conversion_Context();

		// Act.
		$converted = $converter->convert( $context, [ 'property' => 'text-align', 'value' => $value ] );

		// Assert.
		if ( null === $expected ) {
			$this->assertFalse( $converted );
			$this->assertNull( $context->get_prop( 'text-align' ) );
			return;
		}

		$this->assertTrue( $converted );
		$this->assertSame(
			[ '$$type' => 'string', 'value' => $expected ],
			$context->get_prop( 'text-align' )
		);
	}

	public function values(): array {
		return [
			'left in ltr is start' => [ 'left', false, 'start' ],
			'right in ltr is end' => [ 'right', false, 'end' ],
			'left in rtl is end' => [ 'left', true, 'end' ],
			'right in rtl is start' => [ 'right', true, 'start' ],
			'uppercase keyword is normalized' => [ 'LEFT', false, 'start' ],
			'logical start is kept' => [ 'start', false, 'start' ],
			'logical end is kept' => [ 'end', true, 'end' ],
			'center is kept' => [ 'center', false, 'center' ],
			'justify is kept' => [ 'justify', false, 'justify' ],
			'unknown value declines' => [ 'sideways', false, null ],
		];
	}
}
