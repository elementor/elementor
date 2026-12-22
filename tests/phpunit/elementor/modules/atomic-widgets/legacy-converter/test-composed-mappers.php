<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The legacy widgets that become compositions of atomic elements.
 */
class Test_Composed_Mappers extends Elementor_Test_Base {
	public function test_map__icon_list_becomes_a_list_with_markers() {
		// Act.
		[ $node, $entry ] = $this->convert( 'icon-list', [
			'icon_list' => [
				[
					'_id' => 'a',
					'text' => 'First',
					'selected_icon' => [
						'value' => 'fas fa-check',
						'library' => 'fa-solid',
					],
				],
				[
					'_id' => 'b',
					'text' => 'Second',
					'selected_icon' => [
						'value' => 'fas fa-check',
						'library' => 'fa-solid',
					],
				],
			],
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-list', $node['elType'] );
		$this->assertTrue( $node['settings']['show_markers']['value'] );
		$this->assertCount( 2, $node['elements'] );

		$item = $node['elements'][0];
		$this->assertSame( 'e-list-item', $item['elType'] );
		$this->assertSame( [ 'e-list-item-marker', 'e-list-item-content' ], array_column( $item['elements'], 'elType' ) );
		$this->assertSame( 'e-svg', $item['elements'][0]['elements'][0]['widgetType'] );
		$this->assertSame( 'First', $item['elements'][1]['elements'][0]['settings']['paragraph']['value'] );
	}

	public function test_map__social_icons_become_a_row_of_linked_icons() {
		// Act.
		[ $node, $entry ] = $this->convert( 'social-icons', [
			'social_icon_list' => [
				[
					'_id' => 'a',
					'social_icon' => [
						'value' => 'fab fa-facebook',
						'library' => 'fa-brands',
					],
					'link' => [ 'url' => 'https://facebook.com/elementor' ],
				],
				[
					'_id' => 'b',
					'social_icon' => [
						'value' => 'fab fa-x-twitter',
						'library' => 'fa-brands',
					],
					'link' => [
						'url' => 'https://x.com/elemntor',
						'is_external' => 'on',
					],
				],
			],
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-flexbox', $node['elType'] );
		$this->assertSame( [ 'e-svg', 'e-svg' ], array_column( $node['elements'], 'widgetType' ) );
		$this->assertSame( 'https://facebook.com/elementor', $node['elements'][0]['settings']['link']['value']['destination']['value'] );
		$this->assertTrue( $node['elements'][1]['settings']['link']['value']['isTargetBlank']['value'] );
	}

	public function test_map__toggle_becomes_an_accordion_with_its_items_open() {
		// Act.
		[ $node, $entry ] = $this->convert( 'toggle', [
			'tabs' => [
				[
					'_id' => 'a',
					'tab_title' => 'First <em>question</em>',
					'tab_content' => '<p>Answer</p>',
				],
				[
					'_id' => 'b',
					'tab_title' => 'Second',
					'tab_content' => '<h3>Title</h3><p>Text</p>',
				],
			],
		] );

		// Assert.
		$this->assertSame( 'e-accordion', $node['elType'] );
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'] );
		$this->assertSame( [ 'The icon moved to the end of the title' ], $entry['notes'] );
		$this->assertCount( 2, $node['elements'] );

		$items = $node['elements'];
		$this->assertSame( 'First question', $items[0]['editor_settings']['title'] );
		$this->assertSame( 'Second', $items[1]['editor_settings']['title'] );

		$content = end( $items[1]['elements'] );
		$this->assertSame( [ 'e-heading', 'e-paragraph' ], array_column( $content['elements'], 'widgetType' ) );
	}

	public function test_map__nav_menu_becomes_a_menu_with_the_top_level_items() {
		if ( ! Conversion_Context::has_type( 'e-menu' ) ) {
			$this->markTestSkipped( 'The atomic menu is not registered' );
		}

		// Arrange.
		$menu_id = wp_create_nav_menu( 'Converter menu ' . wp_generate_password( 6, false ) );
		$this->assertIsInt( $menu_id );
		$parent = wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Home',
			'menu-item-url' => 'https://example.com/',
			'menu-item-status' => 'publish',
		] );
		wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Child',
			'menu-item-url' => 'https://example.com/child',
			'menu-item-parent-id' => $parent,
			'menu-item-status' => 'publish',
		] );

		// Act.
		[ $node, $entry ] = $this->convert( 'nav-menu', [
			'menu' => (string) $menu_id,
			'layout' => 'horizontal',
		] );

		// Assert.
		$this->assertSame( 'e-menu', $node['elType'] );
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'], 'The sub-menu item is reported' );

		$items = $this->find( $node, 'e-menu-items' );
		$this->assertNotNull( $items );
		$this->assertCount( 1, $items['elements'], 'Only the top-level item' );
		$this->assertStringContainsString( '"Home"', wp_json_encode( $items['elements'][0] ) );
		$this->assertStringNotContainsString( '"Child"', wp_json_encode( $items['elements'][0] ) );
	}

	private function convert( string $type, array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 'w1',
				'elType' => 'widget',
				'widgetType' => $type,
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
	}

	private function find( array $node, string $el_type ): ?array {
		if ( $el_type === ( $node['elType'] ?? '' ) ) {
			return $node;
		}

		foreach ( $node['elements'] ?? [] as $child ) {
			$found = $this->find( $child, $el_type );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}
}
