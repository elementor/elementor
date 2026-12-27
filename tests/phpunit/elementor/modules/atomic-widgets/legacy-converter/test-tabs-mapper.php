<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Tabs_Mapper extends Elementor_Test_Base {
	const TABS = [
		[
			'_id' => 'a',
			'tab_title' => 'Shipping',
			'tab_content' => '<p>We ship worldwide.</p>',
		],
		[
			'_id' => 'b',
			'tab_title' => 'Returns',
			'tab_content' => '<p>Within 30 days.</p><p>No questions asked.</p>',
		],
	];

	public function test_map__tabs_become_atomic_tabs_with_a_menu_and_a_content_area() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'tabs' => self::TABS,
			'tab_active_color' => '#ff0000',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-tabs', $node['elType'] );
		$this->assertSame( 0, $node['settings']['default-active-tab']['value'] );
		$this->assertSame( [ 'e-tabs-menu', 'e-tabs-content-area' ], array_column( $node['elements'], 'elType' ) );

		[ $menu, $area ] = $node['elements'];

		$this->assertSame( [ 'e-tab', 'e-tab' ], array_column( $menu['elements'], 'elType' ) );
		$this->assertSame( [ 'Shipping', 'Returns' ], array_map( fn( $tab ) => $tab['editor_settings']['title'], $menu['elements'] ) );
		$this->assertSame( 'Shipping', $menu['elements'][0]['elements'][0]['settings']['paragraph']['value'] );
		$this->assertSame( 'span', $menu['elements'][0]['elements'][0]['settings']['tag']['value'] );

		$this->assertSame( [ 'e-tab-content', 'e-tab-content' ], array_column( $area['elements'], 'elType' ) );
		$this->assertSame( [ 'Shipping content', 'Returns content' ], array_map( fn( $panel ) => $panel['editor_settings']['title'], $area['elements'] ) );
		$this->assertCount( 2, $area['elements'][1]['elements'] );
		$this->assertSame( 'Within 30 days.', $area['elements'][1]['elements'][0]['settings']['paragraph']['value'] );

		// The active color is the tab's selected state.
		$states = array_column( array_column( reset( $menu['elements'][0]['styles'] )['variants'], 'meta' ), 'state' );
		$this->assertContains( 'e--selected', $states );
	}

	public function test_map__vertical_tabs_put_the_menu_beside_the_content() {
		// Act.
		[ $node ] = $this->convert( [
			'tabs' => self::TABS,
			'type' => 'vertical',
			'tabs_align_vertical' => 'center',
		] );

		// Assert.
		[ $menu, $area ] = $node['elements'];

		$this->assertSame( 'row', $this->prop( $node, 'flex-direction' ) );
		$this->assertSame( 'column', $this->prop( $menu, 'flex-direction' ) );
		$this->assertSame( 'center', $this->prop( $menu, 'justify-content' ) );
		$this->assertEquals( 1, $this->prop( $area, 'flex' )['flexGrow']['value'] );
	}

	public function test_map__keeps_tabs_without_items_legacy() {
		// Act.
		[ $node, $entry ] = $this->convert( [ 'tabs' => [] ] );

		// Assert.
		$this->assertSame( 'tabs', $node['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
	}

	private function convert( array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 't1',
				'elType' => 'widget',
				'widgetType' => 'tabs',
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
	}

	/**
	 * A desktop style prop's plain value (`flex-direction` → 'row'); a composite prop (`flex`) comes as its value array.
	 */
	private function prop( array $node, string $property ) {
		$style = reset( $node['styles'] );

		foreach ( $style['variants'] ?? [] as $variant ) {
			if ( empty( $variant['meta']['breakpoint'] ) || 'desktop' === $variant['meta']['breakpoint'] ) {
				if ( empty( $variant['meta']['state'] ) && isset( $variant['props'][ $property ] ) ) {
					$value = $variant['props'][ $property ];

					return is_array( $value ) ? ( $value['value']['size'] ?? $value['value'] ) : $value;
				}
			}
		}

		return null;
	}
}
