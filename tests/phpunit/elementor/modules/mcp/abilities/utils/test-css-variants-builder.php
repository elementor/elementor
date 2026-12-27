<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
use Elementor\Modules\Mcp\Abilities\Appliers\Style_Applier;
use Elementor\Modules\Mcp\Abilities\Utils\Css_Converter_Factory;
use Elementor\Modules\Mcp\Abilities\Utils\Css_Variants_Builder;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;
use Elementor\Modules\Variables\Services\Variables_Service;
use PHPUnit\Framework\TestCase;

class Test_Css_Variants_Builder extends TestCase {
	const ACTIVE_BREAKPOINTS = [ 'desktop', 'tablet', 'mobile' ];
	const CONFIG_ID = 'label';
	const LICENSE_FILTER = 'elementor/atomic_widgets/editor_data/element_styles';

	private $keep_custom_css;

	public function setUp(): void {
		parent::setUp();

		$this->keep_custom_css = fn( $filtered_styles, $original_styles ) => $original_styles;
	}

	public function tearDown(): void {
		remove_filter( self::LICENSE_FILTER, $this->keep_custom_css );

		parent::tearDown();
	}

	public function test_build_style__converts_breakpoint_and_state_blocks_into_variants() {
		// Arrange.
		$builder = $this->make_builder();
		$warnings = Warnings_Bag::make();

		// Act.
		$result = $builder->build_style( 'padding: 12px 16px; &:hover { color: #111111; } @media(--mobile) { padding: 8px; }', self::CONFIG_ID, $warnings );

		// Assert.
		$variants = array_column(
			array_map( fn( $variant ) => [ 'key' => $variant['meta']['breakpoint'] . '/' . ( $variant['meta']['state'] ?? 'normal' ), 'variant' => $variant ], $result['style']['variants'] ),
			'variant',
			'key'
		);
		$this->assertNull( $result['error'] );
		$this->assertTrue( $warnings->is_empty() );
		$this->assertEqualsCanonicalizing( [ 'desktop/normal', 'desktop/hover', 'mobile/normal' ], array_keys( $variants ) );
		$this->assertSame( 'dimensions', $variants['desktop/normal']['props']['padding']['$$type'] );
		$this->assertArrayNotHasKey( 'null_props', $variants['mobile/normal'] );
	}

	public function test_build_style__writes_a_class_state_block_with_its_class() {
		// Arrange.
		$builder = $this->make_builder();
		$warnings = Warnings_Bag::make();

		// Act.
		$result = $builder->build_style( 'color: #111111; &:selected { color: #222222; }', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertTrue( $warnings->is_empty() );
		$this->assertEqualsCanonicalizing( [ null, 'e--selected' ], array_column( array_column( $result['style']['variants'], 'meta' ), 'state' ) );
	}

	public function test_build_style__matches_the_local_style_written_by_style() {
		// Arrange.
		$css = 'gap: 8px; border-radius: 999px; &:hover { opacity: 0.8; } @media(--tablet) { gap: 4px; }';
		$builder = $this->make_builder();
		$node = [ 'id' => 'a1', 'settings' => [], 'styles' => [] ];
		$index = [ self::CONFIG_ID => &$node ];

		// Act.
		$result = $builder->build_style( $css, self::CONFIG_ID, Warnings_Bag::make() );
		( new Style_Applier( Css_Converter_Factory::create( null ), self::ACTIVE_BREAKPOINTS ) )->apply( $index, [ self::CONFIG_ID => $css ] );

		// Assert.
		$this->assertSame( reset( $node['styles'] )['variants'], $result['style']['variants'] );
	}

	public function test_build__warns_about_declarations_kept_as_custom_css() {
		// Arrange.
		add_filter( self::LICENSE_FILTER, $this->keep_custom_css, 10, 2 );
		$builder = $this->make_builder();
		$warnings = Warnings_Bag::make();

		// Act.
		$result = $builder->build( 'color: red; align-items: baseline;', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertNull( $result['error'] );
		$this->assertSame( [ Css_Variants_Builder::CUSTOM_CSS_FALLBACK_CODE ], $warnings->codes() );
		$this->assertSame( self::CONFIG_ID, $warnings->all()[0]['config_id'] );
		$this->assertStringContainsString( 'align-items: baseline', $warnings->all()[0]['message'] );
		$this->assertStringNotContainsString( 'color: red', $warnings->all()[0]['message'] );
		$this->assertSame( [ 'align-items: baseline' ], $warnings->all()[0]['data']['declarations'] );
	}

	public function test_build__skips_the_custom_css_warning_when_opted_out() {
		// Arrange.
		add_filter( self::LICENSE_FILTER, $this->keep_custom_css, 10, 2 );
		$builder = $this->make_builder()->without_custom_css_fallback_warning();
		$warnings = Warnings_Bag::make();

		// Act.
		$result = $builder->build_style( 'color: red; align-items: baseline;', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertTrue( $warnings->is_empty() );
		$this->assertNotEmpty( $result['style']['variants'][0]['custom_css'] );
	}

	public function test_build__still_reports_dropped_custom_css_when_the_fallback_warning_is_off() {
		// Arrange.
		$builder = $this->make_builder()->without_custom_css_fallback_warning();
		$warnings = Warnings_Bag::make();

		// Act.
		$builder->build( 'color: red; align-items: baseline;', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertSame( [ Css_Variants_Builder::UNSUPPORTED_CSS_CODE ], $warnings->codes() );
	}

	public function test_build__reports_dropped_custom_css_as_unsupported() {
		// Arrange.
		$builder = $this->make_builder();
		$warnings = Warnings_Bag::make();

		// Act.
		$builder->build( 'color: red; align-items: baseline;', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertSame( [ Css_Variants_Builder::UNSUPPORTED_CSS_CODE ], $warnings->codes() );
		$this->assertStringContainsString( 'align-items: baseline', $warnings->all()[0]['message'] );
		$this->assertSame( [ 'align-items: baseline' ], $warnings->all()[0]['data']['declarations'] );
	}

	public function test_build__leaves_unknown_variables_out_of_the_custom_css_warning() {
		// Arrange.
		add_filter( self::LICENSE_FILTER, $this->keep_custom_css, 10, 2 );
		$css = 'white-space: nowrap; color: var(--qa-missing);';
		$builder = new Css_Variants_Builder( $this->make_converter_with_custom_css( $css ), self::ACTIVE_BREAKPOINTS, $this->make_variables_service() );
		$warnings = Warnings_Bag::make();

		// Act.
		$builder->build( $css, self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertSame( [ Css_Variants_Builder::CUSTOM_CSS_FALLBACK_CODE, Css_Variants_Builder::UNKNOWN_VARIABLE_CODE ], $warnings->codes() );
		$this->assertStringContainsString( 'white-space: nowrap', $warnings->all()[0]['message'] );
		$this->assertStringNotContainsString( 'qa-missing', $warnings->all()[0]['message'] );
	}

	public function test_build_style__returns_the_parse_error_and_no_style() {
		// Arrange.
		$builder = $this->make_builder();
		$warnings = Warnings_Bag::make();

		// Act.
		$result = $builder->build_style( '@media(--nonexistent) { color: red; }', self::CONFIG_ID, $warnings );

		// Assert.
		$this->assertStringContainsString( 'nonexistent', $result['error'] );
		$this->assertNull( $result['style'] );
		$this->assertTrue( $warnings->is_empty() );
	}

	private function make_builder(): Css_Variants_Builder {
		return new Css_Variants_Builder( Css_Converter_Factory::create( null ), self::ACTIVE_BREAKPOINTS );
	}

	private function make_converter_with_custom_css( string $css ): Css_Converter {
		$converter = $this->createMock( Css_Converter::class );
		$converter->method( 'parse_nested' )->willReturn( [ 'blocks' => [ [ 'selector' => null, 'css' => $css ] ] ] );
		$converter->method( 'convert' )->willReturn( [ 'props' => [], 'customCss' => $css, 'rejected' => [] ] );

		return $converter;
	}

	private function make_variables_service(): Variables_Service {
		$service = $this->createMock( Variables_Service::class );
		$service->method( 'find_by_label_or_id' )->willReturn( null );

		return $service;
	}
}
