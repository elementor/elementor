<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Style_Router extends TestCase {
	private function rule( string $selector, array $declarations, ?string $breakpoint = 'desktop', bool $wider_only = false ): array {
		return [
			'selector' => $selector,
			'breakpoint' => $breakpoint,
			'declarations' => $declarations,
			'wider_only' => $wider_only,
		];
	}

	private function router( array $variable_routes = [] ): Style_Router {
		return new Style_Router(
			[
				'' => [ 'target' => 'root', 'state' => null ],
				':hover' => [ 'target' => 'root', 'state' => Style_Router::STATE_HOVER ],
				' .ignored' => false,
			],
			$variable_routes
		);
	}

	public function test_route__writes_declarations_per_breakpoint_and_state() {
		// Act.
		$router = $this->router()->route( [
			$this->rule( '', [ 'color' => 'red' ] ),
			$this->rule( '', [ 'color' => 'blue' ], 'mobile' ),
			$this->rule( ':hover', [ 'color' => 'green' ] ),
		] );

		// Assert.
		$this->assertSame( 'red', $router->get( 'root', 'color' ) );
		$this->assertSame( 'blue', $router->get( 'root', 'color', 'mobile' ) );
		$this->assertSame( [ 'color' => 'green' ], $router->get_target( 'root' )['desktop']['hover'] );
	}

	public function test_route__drops_unknown_selectors_and_breakpoints_and_ignores_false_routes() {
		// Act.
		$router = $this->router()->route( [
			$this->rule( ' .unknown', [ 'color' => 'red' ] ),
			$this->rule( '', [ 'width' => '10px' ], null ),
			$this->rule( ':hover', [ 'color' => 'red' ], 'mobile' ),
			$this->rule( ' .ignored', [ 'color' => 'red' ] ),
		] );

		// Assert.
		$this->assertFalse( $router->has( 'root', 'color' ) );
		$this->assertCount( 3, $router->get_dropped() );
	}

	public function test_route__strips_css_comments_from_values() {
		$router = $this->router()->route( [ $this->rule( '', [ 'order' => '-99999 /* order start hack */' ] ) ] );

		$this->assertSame( '-99999', $router->get( 'root', 'order' ) );
	}

	public function test_unwrap_legacy_variables() {
		$this->assertSame( '20px', Style_Router::unwrap_legacy_variables( 'var(--container-widget-width, 20px)' ) );
		$this->assertSame( '30px', Style_Router::unwrap_legacy_variables( 'calc(10px + 20px)' ) );
		$this->assertSame( 'red', Style_Router::unwrap_legacy_variables( 'red' ) );
	}

	public function test_first_font_family() {
		$this->assertSame( 'Sora', Style_Router::first_font_family( '"Sora", Sans-serif' ) );
		$this->assertSame( 'Open Sans', Style_Router::first_font_family( "'Open Sans', sans-serif" ) );
	}

	public function test_transform_value__keeps_the_legacy_order_and_leaves_defaults_out() {
		// Act.
		$value = Style_Router::transform_value( [
			'translateY' => '116px',
			'rotateZ' => '10deg',
			'flipX' => '-1',
			'skewX' => '0deg',
		] );

		// Assert.
		$this->assertSame( 'rotateZ(10deg) translateY(116px) scaleX(-1)', $value );
	}

	public function test_transform_value__combines_scale_and_flip() {
		$this->assertSame( 'scaleX(-1.5) scaleY(1.5)', Style_Router::transform_value( [ 'scale' => '1.5', 'flipX' => '-1' ] ) );
		$this->assertSame( '', Style_Router::transform_value( [ 'scale' => '1' ] ) );
	}

	public function test_compose_transforms__hover_keeps_the_base_parts_and_adds_a_transition() {
		// Arrange.
		$router = $this->router( Style_Router::transform_variables() )->route( [
			$this->rule( '', [ '--e-transform-translateY' => '20px' ] ),
			$this->rule( ':hover', [ '--e-transform-flipX' => '-1' ] ),
		] );

		// Act.
		$router->compose_transforms( 'root' );

		// Assert.
		$desktop = $router->get_target( 'root' )['desktop'];
		$this->assertSame( 'translateY(20px)', $desktop['']['transform'] );
		$this->assertSame( 'translateY(20px) scaleX(-1)', $desktop['hover']['transform'] );
		$this->assertSame( 'transform 400ms', $desktop['']['transition'] );
		$this->assertArrayNotHasKey( Style_Router::TRANSFORM_PREFIX . 'translateY', $desktop[''] );
	}

	public function test_compose_transforms__a_smaller_breakpoint_keeps_the_desktop_parts() {
		// Arrange.
		$router = $this->router( Style_Router::transform_variables() )->route( [
			$this->rule( '', [ '--e-transform-translateY' => '116px', '--e-transform-rotateZ' => '5deg' ] ),
			$this->rule( '', [ '--e-transform-translateY' => '65px' ], 'tablet' ),
		] );

		// Act.
		$router->compose_transforms( 'root' );

		// Assert.
		$this->assertSame( 'rotateZ(5deg) translateY(65px)', $router->get( 'root', 'transform', 'tablet' ) );
	}

	public function test_reset_below_wider_only__writes_the_legacy_default_on_the_next_smaller_breakpoint() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'width' => '425px' ], 'desktop', true ),
			$this->rule( '', [ 'height' => '10px' ], 'desktop', true ),
		] );

		// Act.
		$router->reset_below_wider_only( 'root', [ 'width' => '100%' ] );

		// Assert.
		$this->assertSame( '100%', $router->get( 'root', 'width', 'tablet' ) );
		$this->assertNull( $router->get( 'root', 'height', 'tablet' ), 'No default is known for height.' );
	}

	public function test_reset_below_wider_only__keeps_the_smaller_breakpoints_own_value() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'width' => '425px' ], 'desktop', true ),
			$this->rule( '', [ 'width' => '400px' ], 'tablet', true ),
		] );

		// Act.
		$router->reset_below_wider_only( 'root', [ 'width' => '100%' ] );

		// Assert.
		$this->assertSame( '400px', $router->get( 'root', 'width', 'tablet' ) );
		$this->assertSame( '100%', $router->get( 'root', 'width', 'mobile' ) );
	}

	public function test_reset_below_wider_only__ignores_an_extra_breakpoint() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'width' => '425px' ], 'widescreen', true ),
		] );

		// Act.
		$router->reset_below_wider_only( 'root', [ 'width' => '100%' ] );

		// Assert.
		$this->assertNull( $router->get( 'root', 'width', 'tablet' ), 'Widescreen has no place in the atomic cascade, so tablet keeps its own value.' );
		$this->assertNull( $router->get( 'root', 'width', 'desktop' ) );
	}

	public function test_merge_target_and_rewrite() {
		// Arrange.
		$router = $this->router();
		$router->set( 'line', 'height', '2px' );
		$router->set( 'root', 'text-align', 'center' );

		// Act.
		$router->merge_target( 'line', 'root' );
		$router->rewrite( 'root', 'text-align', fn() => [ 'margin-left' => 'auto', 'margin-right' => 'auto' ] );

		// Assert.
		$this->assertSame( [], $router->get_target( 'line' ) );
		$this->assertSame( '2px', $router->get( 'root', 'height' ) );
		$this->assertSame( 'auto', $router->get( 'root', 'margin-left' ) );
		$this->assertFalse( $router->has( 'root', 'text-align' ) );
	}

	public function test_route__pattern_keys_match_selectors_by_regex() {
		// Arrange.
		$router = new Style_Router( [
			'~sub-menu|dropdown' => [ 'target' => 'left-out', 'state' => null ],
			'~:before' => false,
		] );

		// Act.
		$router->route( [
			$this->rule( ' .elementor-nav-menu--dropdown a', [ 'color' => 'red' ] ),
			$this->rule( ' .e--pointer a:before', [ 'color' => 'blue' ] ),
			$this->rule( ' .unknown', [ 'color' => 'green' ] ),
		] );

		// Assert.
		$this->assertSame( 'red', $router->get( 'left-out', 'color' ) );
		$this->assertFalse( $router->has( 'left-out', 'color', 'tablet' ) );
		$this->assertCount( 1, $router->get_dropped() );
	}

	public function test_cascaded__falls_back_to_the_next_wider_breakpoint() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'gap' => '10px' ] ),
			$this->rule( '', [ 'width' => '50%' ], 'tablet' ),
		] );

		// Assert.
		$this->assertSame( '10px', $router->cascaded( 'root', 'gap', 'mobile' ) );
		$this->assertSame( '50%', $router->cascaded( 'root', 'width', 'mobile' ) );
		$this->assertNull( $router->cascaded( 'root', 'width' ) );
	}

	public function test_gaps_to_shorthand__fills_the_missing_side_from_the_cascade_or_the_default() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'row-gap' => '20px' ] ),
			$this->rule( '', [ 'column-gap' => '5px' ], 'mobile' ),
		] );

		// Act.
		$router->gaps_to_shorthand( 'root', '0px' );

		// Assert.
		$this->assertSame( '20px 0px', $router->get( 'root', 'gap' ) );
		$this->assertNull( $router->get( 'root', 'gap', 'tablet' ) );
		$this->assertSame( '20px 5px', $router->get( 'root', 'gap', 'mobile' ) );
		$this->assertFalse( $router->has( 'root', 'row-gap' ) );
		$this->assertFalse( $router->has( 'root', 'column-gap', 'mobile' ) );
	}

	public function test_copy_target__keeps_the_source() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'color' => 'red' ] ),
			$this->rule( ':hover', [ 'color' => 'blue' ] ),
		] );

		// Act.
		$router->copy_target( 'root', 'copy' );

		// Assert.
		$this->assertSame( $router->get_target( 'root' ), $router->get_target( 'copy' ) );
		$this->assertSame( 'red', $router->get( 'root', 'color' ) );
	}

	public function test_css__writes_hover_and_breakpoints() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'color' => 'red' ] ),
			$this->rule( ':hover', [ 'color' => 'blue' ] ),
			$this->rule( '', [ 'color' => 'green' ], 'mobile' ),
		] );

		// Assert.
		$this->assertSame( 'color: red; &:hover { color: blue; } @media(--mobile) { color: green; }', $router->css( 'root' ) );
	}

	public function test_css__writes_the_selected_state() {
		// Arrange.
		$router = ( new Style_Router( [
			'' => [ 'target' => 'root', 'state' => null ],
			'.active' => [ 'target' => 'root', 'state' => Style_Router::STATE_SELECTED ],
		] ) )->route( [
			$this->rule( '', [ 'color' => 'red' ] ),
			$this->rule( '.active', [ 'color' => 'blue' ] ),
		] );

		// Assert.
		$this->assertSame( 'color: red; &:selected { color: blue; }', $router->css( 'root' ) );
	}

	public function test_complete_background_layers__fills_a_smaller_breakpoint_and_hover_from_the_cascade() {
		// Arrange.
		$router = $this->router()->route( [
			$this->rule( '', [ 'background-image' => 'url(a.jpg)', 'background-size' => 'cover', 'background-repeat' => 'no-repeat' ] ),
			$this->rule( '', [ 'background-position' => 'top center' ], 'mobile' ),
			$this->rule( ':hover', [ 'background-image' => 'url(b.jpg)' ] ),
			$this->rule( '', [ 'color' => 'red' ], 'tablet' ),
		] );

		// Act.
		$router->complete_background_layers( 'root' );

		// Assert.
		$this->assertSame(
			[ 'background-image' => 'url(a.jpg)', 'background-position' => 'top center', 'background-size' => 'cover', 'background-repeat' => 'no-repeat' ],
			$router->get_target( 'root' )['mobile'][''],
			'The mobile layer gets the desktop image first, then the fields it did not set'
		);
		$this->assertSame(
			[ 'background-image' => 'url(b.jpg)', 'background-size' => 'cover', 'background-repeat' => 'no-repeat' ],
			$router->get_target( 'root' )['desktop']['hover'],
			'The hover keeps its own image and takes the other fields'
		);
		$this->assertSame( [ 'color' => 'red' ], $router->get_target( 'root' )['tablet'][''], 'A breakpoint without background fields is left alone' );
	}

	public function test_complete_background_layers__drops_fields_without_an_image_and_puts_the_image_first() {
		// Arrange.
		$no_image = $this->router()->route( [
			$this->rule( '', [ 'background-size' => 'cover', 'color' => 'red' ] ),
			$this->rule( '', [ 'background-repeat' => 'no-repeat' ], 'mobile' ),
		] );
		$image_last = $this->router()->route( [
			$this->rule( '', [ 'background-attachment' => 'fixed', 'width' => '10px', 'background-image' => 'url(a.jpg)' ] ),
		] );

		// Act.
		$no_image->complete_background_layers( 'root' );
		$image_last->complete_background_layers( 'root' );

		// Assert.
		$this->assertSame( [ 'color' => 'red' ], $no_image->get_target( 'root' )['desktop'][''], 'Fields with no image to paint are dropped' );
		$this->assertSame( [], $no_image->get_target( 'root' )['mobile'][''] );
		$this->assertSame(
			[ 'width' => '10px', 'background-image' => 'url(a.jpg)', 'background-attachment' => 'fixed' ],
			$image_last->get_target( 'root' )['desktop'][''],
			'The image is written before the other layer fields'
		);
	}

	public function test_expand_logical_pairs__splits_two_values_into_start_and_end() {
		// Act.
		$declarations = Style_Router::expand_logical_pairs( [
			'padding-inline' => '10px calc( 5px + 2% )',
			'color' => 'red',
		] );

		// Assert.
		$this->assertSame( [
			'padding-inline-start' => '10px',
			'padding-inline-end' => 'calc( 5px + 2% )',
			'color' => 'red',
		], $declarations );
	}

	public function test_expand_logical_pairs__repeats_one_value_on_both_sides() {
		// Act.
		$declarations = Style_Router::expand_logical_pairs( [ 'margin-block' => '0px' ] );

		// Assert.
		$this->assertSame( [
			'margin-block-start' => '0px',
			'margin-block-end' => '0px',
		], $declarations );
	}
}
