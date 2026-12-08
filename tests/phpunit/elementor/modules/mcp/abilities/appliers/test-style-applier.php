<?php

namespace Elementor {
	if ( ! class_exists( 'Elementor\Utils' ) ) {
		class Utils {
			public static function generate_random_string(): string {
				return dechex( rand() );
			}

			public static function has_pro(): bool {
				return true;
			}
		}
	}
}

namespace {
	if ( ! defined( 'ABSPATH' ) ) {
		exit;
	}

	if ( ! function_exists( 'wp_rand' ) ) {
		function wp_rand( $min = 0, $max = 0 ) {
			return rand( (int) $min, (int) ( $max ?: PHP_INT_MAX ) );
		}
	}

	use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
	use Elementor\Modules\Mcp\Abilities\Appliers\Style_Applier;
	use Elementor\Modules\Variables\Services\Variables_Service;
	use PHPUnit\Framework\TestCase;

	class Test_Style_Applier extends TestCase {

		private array $active_breakpoints = [ 'desktop', 'mobile', 'tablet' ];

		private function make_converter( array $parse_nested_map = [], array $convert_map = [] ): Css_Converter {
			$converter = $this->createMock( Css_Converter::class );

			if ( ! empty( $parse_nested_map ) ) {
				$converter->method( 'parse_nested' )->willReturnMap( $parse_nested_map );
			} else {
				$converter->method( 'parse_nested' )
					->willReturn( [ 'blocks' => [ [ 'selector' => null, 'css' => '' ] ] ] );
			}

			if ( ! empty( $convert_map ) ) {
				$converter->method( 'convert' )->willReturnMap( $convert_map );
			} else {
				$converter->method( 'convert' )
					->willReturn( [ 'props' => [], 'customCss' => '', 'rejected' => [] ] );
			}

			return $converter;
		}

		private function make_applier( Css_Converter $converter ): Style_Applier {
			return new Style_Applier( $converter, $this->active_breakpoints );
		}

		public function test_apply__returns_empty_result_when_styles_is_empty() {
			// Arrange.
			$applier = $this->make_applier( $this->make_converter() );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [] );

			// Assert.
			$this->assertNull( $result['error'] );
			$this->assertTrue( $result['warnings']->is_empty() );
			$this->assertEmpty( $node['styles'] );
		}

		public function test_apply__flat_css_creates_desktop_variant_in_new_local_style() {
			// Arrange.
			$css       = 'color: red;';
			$converter = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] ] ],
				[ [ $css, [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ] );

			// Assert.
			$this->assertNull( $result['error'] );
			$this->assertCount( 1, $node['styles'] );
			$style_id = array_key_first( $node['styles'] );
			$this->assertStringStartsWith( 'e-', $style_id );
			$this->assertSame( 'desktop', $node['styles'][ $style_id ]['variants'][0]['meta']['breakpoint'] );
			$this->assertArrayHasKey( 'color', $node['styles'][ $style_id ]['variants'][0]['props'] );
			$this->assertContains( $style_id, $node['settings']['classes']['value'] );
		}

		public function test_apply__warns_about_a_variable_reference_that_matches_no_variable() {
			// Arrange.
			$css       = 'font-family: var(--qa-missing); color: var(--qa-brand);';
			$converter = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] ] ],
				[ [ $css, [ 'props' => [], 'customCss' => 'font-family: var(--qa-missing);', 'rejected' => [] ] ] ]
			);
			$applier = new Style_Applier( $converter, $this->active_breakpoints, $this->make_variables_service( [ 'qa-brand' ] ) );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ] );

			// Assert.
			$unknown = array_values( array_filter( $result['warnings']->all(), fn( $warning ) => 'unknown_variable' === $warning['code'] ) );
			$this->assertCount( 1, $unknown );
			$this->assertStringContainsString( 'var(--qa-missing)', $unknown[0]['message'] );
			$this->assertStringNotContainsString( 'qa-brand', $unknown[0]['message'] );
		}

		public function test_apply__does_not_warn_when_every_variable_reference_exists() {
			// Arrange.
			$css       = 'color: var(--qa-brand);';
			$converter = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] ] ],
				[ [ $css, [ 'props' => [ 'color' => [ '$$type' => 'global-color-variable', 'value' => 'e-gv-1' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = new Style_Applier( $converter, $this->active_breakpoints, $this->make_variables_service( [ 'qa-brand' ] ) );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ] );

			// Assert.
			$this->assertTrue( $result['warnings']->is_empty() );
		}

		private function make_variables_service( array $existing_labels ): Variables_Service {
			$service = $this->createMock( Variables_Service::class );
			$service->method( 'find_by_label_or_id' )->willReturnCallback(
				fn( string $needle ) => in_array( $needle, $existing_labels, true ) ? [ 'label' => $needle ] : null
			);

			return $service;
		}

		public function test_apply__menu_item_state_alias_is_rejected_on_a_non_menu_item_element() {
			// Arrange.
			$applier = $this->make_applier( $this->make_converter() );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-paragraph', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => '&:current { color: red; }' ] );

			// Assert.
			$codes = array_column( $result['warnings']->all(), 'code' );
			$this->assertContains( 'menu_item_state_not_supported', $codes );
			$this->assertSame( [], $node['styles'] );
		}

		public function test_apply__menu_item_state_block_is_left_out_of_a_non_menu_item_and_the_rest_is_kept() {
			// Arrange.
			$converter = $this->make_converter(
				[ [ 'color: red;', [ 'blocks' => [ [ 'selector' => null, 'css' => 'color: red;' ] ] ] ] ],
				[ [ 'color: red;', [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-paragraph', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => "color: red;\n&:current { color: blue; }" ] );

			// Assert.
			$this->assertContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
			$style_id = array_key_first( $node['styles'] );
			$this->assertCount( 1, $node['styles'][ $style_id ]['variants'] );
			$this->assertSame( 'red', $node['styles'][ $style_id ]['variants'][0]['props']['color']['value'] );
		}

		public function test_apply__menu_item_state_rule_in_a_selector_list_is_left_out_of_a_non_menu_item() {
			// Arrange.
			$converter = $this->make_converter(
				[ [ 'color: red;', [ 'blocks' => [ [ 'selector' => null, 'css' => 'color: red;' ] ] ] ] ],
				[ [ 'color: red;', [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-paragraph', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => "color: red;\n&:current, &:hover { color: blue; }" ] );

			// Assert.
			$this->assertContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
			$style_id = array_key_first( $node['styles'] );
			$this->assertSame( 'red', $node['styles'][ $style_id ]['variants'][0]['props']['color']['value'] );
		}

		public function test_apply__menu_item_state_rule_with_a_media_query_is_left_out_of_a_non_menu_item() {
			// Arrange.
			$converter = $this->make_converter(
				[ [ 'color: red;', [ 'blocks' => [ [ 'selector' => null, 'css' => 'color: red;' ] ] ] ] ],
				[ [ 'color: red;', [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-paragraph', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => "color: red;\n&:current { @media (--mobile) { color: blue; } }" ] );

			// Assert.
			$this->assertContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
			$style_id = array_key_first( $node['styles'] );
			$this->assertSame( 'red', $node['styles'][ $style_id ]['variants'][0]['props']['color']['value'] );
		}

		public function test_apply__menu_item_state_alias_is_rejected_in_any_letter_case_on_a_non_menu_item_element() {
			// Arrange.
			$applier = $this->make_applier( $this->make_converter() );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-paragraph', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => '&:CURRENT { color: red; }' ] );

			// Assert.
			$this->assertContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
			$this->assertSame( [], $node['styles'] );
		}

		public function test_apply__menu_item_state_alias_is_accepted_in_any_letter_case_on_a_menu_item_element() {
			// Arrange.
			$css       = '&:CURRENT { color: red; }';
			$converter = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => '' ], [ 'selector' => ':CURRENT', 'css' => 'color: red;' ] ] ] ] ],
				[
					[ '',              [ 'props' => [], 'customCss' => '', 'rejected' => [] ] ],
					[ 'color: red;',   [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ],
				]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-menu-item', 'settings' => [], 'styles' => [] ];
			$index   = [ 'item-home' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'item-home' => $css ] );

			// Assert.
			$this->assertNull( $result['error'] );
			$this->assertNotContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
			$style_id = array_key_first( $node['styles'] );
			$states   = array_column( array_column( $node['styles'][ $style_id ]['variants'], 'meta' ), 'state' );
			$this->assertContains( 'e--current', $states );
		}

		public function test_apply__menu_item_state_alias_is_accepted_on_a_menu_item_element() {
			// Arrange.
			$applier = $this->make_applier( $this->make_converter() );
			$node    = [ 'id' => 'elem-1', 'widgetType' => 'e-menu-item', 'settings' => [], 'styles' => [] ];
			$index   = [ 'item-home' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'item-home' => '&:current { color: red; }' ] );

			// Assert.
			$this->assertNull( $result['error'] );
			$this->assertNotContains( 'menu_item_state_not_supported', array_column( $result['warnings']->all(), 'code' ) );
		}

		public function test_apply__pseudo_state_css_creates_hover_variant() {
			// Arrange.
			$css       = '&:hover { color: blue; }';
			$hover_css = 'color: blue;';
			$converter = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => '' ], [ 'selector' => ':hover', 'css' => $hover_css ] ] ] ] ],
				[
					[ '',         [ 'props' => [], 'customCss' => '', 'rejected' => [] ] ],
					[ $hover_css, [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'blue' ] ], 'customCss' => '', 'rejected' => [] ] ],
				]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ] );

			// Assert.
			$this->assertNull( $result['error'] );
			$style_id = array_key_first( $node['styles'] );
			$variants = $node['styles'][ $style_id ]['variants'];
			$hover_variants = array_filter( $variants, fn( $v ) => ( $v['meta']['state'] ?? null ) === 'hover' );
			$this->assertCount( 1, $hover_variants );
		}

		public function test_apply__breakpoint_css_creates_mobile_variant() {
			// Arrange.
			$mobile_css = 'font-size: 1rem;';
			$converter  = $this->make_converter(
				[ [ $mobile_css, [ 'blocks' => [ [ 'selector' => null, 'css' => $mobile_css ] ] ] ] ],
				[ [ $mobile_css, [ 'props' => [ 'fontSize' => [ '$$type' => 'string', 'value' => '1rem' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => '@media(--mobile) { ' . $mobile_css . ' }' ] );

			// Assert.
			$this->assertNull( $result['error'] );
			$style_id      = array_key_first( $node['styles'] );
			$variants      = $node['styles'][ $style_id ]['variants'];
			$mobile_vars   = array_filter( $variants, fn( $v ) => ( $v['meta']['breakpoint'] ?? null ) === 'mobile' );
			$this->assertCount( 1, $mobile_vars );
		}

		public function test_apply__patch_mode_preserves_existing_variants_for_other_breakpoints() {
			// Arrange.
			$mobile_variant = [ 'meta' => [ 'breakpoint' => 'mobile', 'state' => null ], 'props' => [ 'fontSize' => [ '$$type' => 'string', 'value' => '1rem' ] ], 'custom_css' => null ];
			$css            = 'color: red;';
			$converter      = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] ] ],
				[ [ $css, [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [
				'id'       => 'elem-1',
				'settings' => [ 'classes' => [ '$$type' => 'classes', 'value' => [ 'e-existing' ] ] ],
				'styles'   => [ 'e-existing' => [ 'id' => 'e-existing', 'label' => 'local', 'type' => 'class', 'variants' => [ $mobile_variant ] ] ],
			];
			$index = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ], 'patch' );

			// Assert.
			$this->assertNull( $result['error'] );
			$variants         = $node['styles']['e-existing']['variants'];
			$mobile_variants  = array_filter( $variants, fn( $v ) => ( $v['meta']['breakpoint'] ?? null ) === 'mobile' );
			$desktop_variants = array_filter( $variants, fn( $v ) => ( $v['meta']['breakpoint'] ?? null ) === 'desktop' );
			$this->assertCount( 1, $mobile_variants, 'Mobile variant must be preserved in patch mode.' );
			$this->assertCount( 1, $desktop_variants, 'Desktop variant must be added.' );
		}

		public function test_apply__replace_mode_removes_existing_variants_for_affected_breakpoints() {
			// Arrange.
			$old_desktop_variant = [ 'meta' => [ 'breakpoint' => 'desktop', 'state' => null ], 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'blue' ] ], 'custom_css' => null ];
			$mobile_variant      = [ 'meta' => [ 'breakpoint' => 'mobile', 'state' => null ], 'props' => [ 'fontSize' => [ '$$type' => 'string', 'value' => '1rem' ] ], 'custom_css' => null ];
			$css                 = 'color: red;';
			$converter           = $this->make_converter(
				[ [ $css, [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] ] ],
				[ [ $css, [ 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'red' ] ], 'customCss' => '', 'rejected' => [] ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [
				'id'       => 'elem-1',
				'settings' => [ 'classes' => [ '$$type' => 'classes', 'value' => [ 'e-existing' ] ] ],
				'styles'   => [ 'e-existing' => [ 'id' => 'e-existing', 'label' => 'local', 'type' => 'class', 'variants' => [ $old_desktop_variant, $mobile_variant ] ] ],
			];
			$index = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $css ], 'replace' );

			// Assert.
			$this->assertNull( $result['error'] );
			$variants         = $node['styles']['e-existing']['variants'];
			$desktop_variants = array_filter( $variants, fn( $v ) => ( $v['meta']['breakpoint'] ?? null ) === 'desktop' );
			$mobile_variants  = array_filter( $variants, fn( $v ) => ( $v['meta']['breakpoint'] ?? null ) === 'mobile' );
			$this->assertCount( 1, $desktop_variants, 'Desktop variant must be replaced.' );
			$this->assertCount( 1, $mobile_variants, 'Mobile variant must be preserved.' );
			$desktop = array_values( $desktop_variants )[0];
			$this->assertSame( 'red', $desktop['props']['color']['value'] ?? null, 'Desktop variant must have new color.' );
		}

		public function test_apply__replace_mode_with_empty_css_wipes_all_variants() {
			// Arrange.
			$existing_variant = [ 'meta' => [ 'breakpoint' => 'desktop', 'state' => null ], 'props' => [ 'color' => [ '$$type' => 'string', 'value' => 'blue' ] ], 'custom_css' => null ];
			$applier          = $this->make_applier( $this->make_converter() );
			$node             = [
				'id'       => 'elem-1',
				'settings' => [ 'classes' => [ '$$type' => 'classes', 'value' => [ 'e-existing' ] ] ],
				'styles'   => [ 'e-existing' => [ 'id' => 'e-existing', 'label' => 'local', 'type' => 'class', 'variants' => [ $existing_variant ] ] ],
			];
			$index = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => '' ], 'replace' );

			// Assert.
			$this->assertNull( $result['error'] );
			$this->assertEmpty( $node['styles']['e-existing']['variants'] );
		}

		public function test_apply__invalid_css_returns_warning() {
			// Arrange.
			$invalid_css = 'color: red; &:hover { unclosed';
			$converter   = $this->make_converter(
				[ [ $invalid_css, [ 'blocks' => [], 'error' => 'Unclosed brace at line 1' ] ] ]
			);
			$applier = $this->make_applier( $converter );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => $invalid_css ] );

			// Assert.
			$warning = $result['warnings']->all()[0] ?? [];
			$this->assertNull( $result['error'] );
			$this->assertSame( 'css_parse_failed', $warning['code'] ?? null );
			$this->assertSame( 'hero-title', $warning['config_id'] ?? null );
			$this->assertStringContainsString( 'Unclosed brace', $warning['message'] ?? '' );
			$this->assertEmpty( $node['styles'] );
		}

		public function test_apply__unknown_breakpoint_returns_warning() {
			// Arrange.
			$applier = $this->make_applier( $this->make_converter() );
			$node    = [ 'id' => 'elem-1', 'settings' => [], 'styles' => [] ];
			$index   = [ 'hero-title' => &$node ];

			// Act.
			$result = $applier->apply( $index, [ 'hero-title' => '@media(--nonexistent) { color: red; }' ] );

			// Assert.
			$warning = $result['warnings']->all()[0] ?? [];
			$this->assertNull( $result['error'] );
			$this->assertSame( 'css_parse_failed', $warning['code'] ?? null );
			$this->assertSame( 'hero-title', $warning['config_id'] ?? null );
			$this->assertStringContainsString( 'nonexistent', $warning['message'] ?? '' );
			$this->assertEmpty( $node['styles'] );
		}
	}
}
