<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Styles;

use Elementor\Modules\AtomicWidgets\Styles\Local_Style_Serializer;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules\AtomicWidgets\Styles
 */
class Test_Local_Style_Serializer extends Elementor_Test_Base {

	public function test_variants_to_css__renders_variants_like_an_element_local_style() {
		// Arrange.
		$variants = [
			$this->variant( 'desktop', null, '#fff' ),
			$this->variant( 'desktop', 'hover', '#f00' ),
			$this->variant( 'mobile', null, '#000' ),
		];

		// Act.
		$css = Local_Style_Serializer::variants_to_css( $variants );

		// Assert.
		$this->assertSame( Local_Style_Serializer::serialize( [ 's-1' => [ 'id' => 's-1', 'variants' => $variants ] ] )['css'], $css );
		$this->assertSame( "color: #fff; &:hover { color: #f00; }\n@media(--mobile) { color: #000; }", $css );
	}

	public function test_variants_to_css__returns_an_empty_string_without_variants() {
		// Act.
		$css = Local_Style_Serializer::variants_to_css( [] );

		// Assert.
		$this->assertSame( '', $css );
	}

	private function variant( string $breakpoint, ?string $state, string $color ): array {
		return [
			'meta' => [ 'breakpoint' => $breakpoint, 'state' => $state ],
			'props' => [ 'color' => [ '$$type' => 'color', 'value' => $color ] ],
			'custom_css' => null,
		];
	}
}
