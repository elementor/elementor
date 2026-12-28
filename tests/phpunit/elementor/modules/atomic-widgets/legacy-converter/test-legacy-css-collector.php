<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Container_Mapper;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Legacy_Css_Collector extends TestCase {
	public function test_split_selector_list__ignores_commas_inside_parentheses() {
		// Act.
		$parts = Legacy_Css_Collector::split_selector_list( '.a:not(.b, .c), .d > .e' );

		// Assert.
		$this->assertSame( [ '.a:not(.b, .c)', '.d > .e' ], $parts );
	}

	public function test_query_hash_to_breakpoint__desktop_plus_is_the_desktop() {
		$this->assertSame( 'desktop', Legacy_Css_Collector::query_hash_to_breakpoint( 'all' ) );
		$this->assertSame( 'desktop', Legacy_Css_Collector::query_hash_to_breakpoint( 'min_desktop' ) );
	}

	public function test_relative_selector__strips_the_wrapper_and_normalizes_spaces() {
		$this->assertSame( ' .elementor-heading-title', Legacy_Css_Collector::relative_selector( '.legacy-wrapper   .elementor-heading-title' ) );
		$this->assertSame( ':not(.x)', Legacy_Css_Collector::relative_selector( '.legacy-wrapper:not( .x )' ) );
		$this->assertSame( '', Legacy_Css_Collector::relative_selector( '.legacy-wrapper' ) );
		$this->assertSame( 'body .other', Legacy_Css_Collector::relative_selector( 'body .other' ) );
	}

	public function test_resolve_direction__ltr_offsets_become_logical() {
		// Act.
		$rule = Legacy_Css_Collector::resolve_direction( 'body:not(.rtl) .legacy-wrapper', [ 'left' => '10px', 'right' => '0' ] );

		// Assert.
		$this->assertSame( '.legacy-wrapper', $rule['selector'] );
		$this->assertSame( [ 'inset-inline-start' => '10px', 'inset-inline-end' => '0' ], $rule['declarations'] );
	}

	public function test_resolve_direction__rtl_rules_are_dropped_and_others_kept() {
		$this->assertNull( Legacy_Css_Collector::resolve_direction( 'body.rtl .legacy-wrapper', [ 'right' => '10px' ] ) );

		$kept = Legacy_Css_Collector::resolve_direction( '.legacy-wrapper', [ 'top' => '5px' ] );
		$this->assertSame( [ 'top' => '5px' ], $kept['declarations'] );
	}

	/**
	 * @dataProvider overlay_colors
	 */
	public function test_with_opacity( string $color, float $opacity, ?string $expected ) {
		$this->assertSame( $expected, Container_Mapper::with_opacity( $color, $opacity ) );
	}

	public function overlay_colors(): array {
		return [
			'hex' => [ '#000000', 0.55, 'rgba(0, 0, 0, 0.55)' ],
			'short hex' => [ '#fff', 0.5, 'rgba(255, 255, 255, 0.5)' ],
			'hex with alpha' => [ '#ff000080', 0.5, 'rgba(255, 0, 0, 0.251)' ],
			'rgba' => [ 'rgba(10, 20, 30, 0.5)', 0.5, 'rgba(10, 20, 30, 0.25)' ],
			'rgb' => [ 'rgb(10 20 30)', 1, 'rgba(10, 20, 30, 1)' ],
			'global variable' => [ 'var(--e-global-color-primary)', 0.5, null ],
		];
	}
}
