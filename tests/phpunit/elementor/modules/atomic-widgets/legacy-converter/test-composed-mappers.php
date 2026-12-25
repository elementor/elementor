<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Nav_Menu_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Posts_Mapper;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\CompositeWidgets\Widgets\Icon_Button\Icon_Button;
use Elementor\Modules\Promotions\Widgets\Pro_Widget_Promotion;
use Elementor\Plugin;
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

	public function test_map__divider_with_text_notes_the_text_it_leaves_out() {
		// Act.
		[ $node, $entry ] = $this->convert( 'divider', [
			'look' => 'line_text',
			'text' => '01',
		] );

		// Assert.
		$this->assertSame( 'e-divider', $node['widgetType'] );
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'] );
		$this->assertContains( 'The divider text "01" was left out: the atomic divider is a plain line', $entry['notes'] );

		[ , $plain ] = $this->convert( 'divider', [] );
		$this->assertSame( Conversion_Report::CONVERTED, $plain['status'], 'A plain line converts without a note' );
	}

	public function test_map__absolutely_positioned_widget_keeps_its_position_and_offsets() {
		// Act.
		[ $node ] = $this->convert( 'icon', [
			'selected_icon' => [
				'value' => 'fas fa-star',
				'library' => 'fa-solid',
			],
			'_position' => 'absolute',
			'_offset_x' => [
				'unit' => '%',
				'size' => 0,
			],
			'_offset_orientation_v' => 'end',
			'_offset_y_end' => [
				'unit' => '%',
				'size' => 5,
			],
		] );

		// Assert.
		$props = $this->desktop_props( $node );
		$this->assertSame( 'absolute', $props['position']['value'] ?? null, wp_json_encode( array_keys( $props ) ) );
		$this->assertSame( 5, $props['inset-block-end']['value']['size'] ?? null );
		$this->assertSame( 0, $props['inset-inline-start']['value']['size'] ?? null );
	}

	public function test_map__hover_animation_is_noted_as_lost() {
		// Act.
		[ , $entry ] = $this->convert( 'icon', [
			'selected_icon' => [
				'value' => 'fas fa-star',
				'library' => 'fa-solid',
			],
			'hover_animation' => 'grow',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'] );
		$this->assertContains( 'The "grow" hover animation has no atomic equivalent', $entry['notes'] );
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
			'tab_active_color' => '#ff0000',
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

		// Every item has the open icon with the active color, not only the first.
		foreach ( $items as $item ) {
			$open_icon = $this->find( $item, 'e-accordion-item-icon-open' );
			$this->assertNotNull( $open_icon );
			$this->assertSame( '#ff0000', $this->desktop_props( $open_icon )['color']['value'] ?? null );
		}

		// The active title color is the header's selected state; the title inherits it.
		$header = $this->find( $items[0], 'e-accordion-item-header' );
		$this->assertSame( '#ff0000', $this->state_props( $header, 'e--selected' )['color']['value'] ?? null );
		$this->assertSame( 'inherit', $this->desktop_props( $this->widgets( $header )[0] )['color']['value'] ?? null );
	}

	public function test_map__icon_list_dividers_become_borders_on_every_item_but_the_last() {
		// Act.
		[ $node, $entry ] = $this->convert( 'icon-list', [
			'divider' => 'yes',
			'divider_weight' => [ 'size' => 2, 'unit' => 'px' ],
			'divider_color' => '#123456',
			'space_between' => [ 'size' => 20, 'unit' => 'px' ],
			'icon_list' => [
				[ '_id' => 'a', 'text' => 'First' ],
				[ '_id' => 'b', 'text' => 'Second' ],
				[ '_id' => 'c', 'text' => 'Third' ],
			],
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( '10', (string) $this->desktop_props( $node )['gap']['value']['size'], 'Half the space is the gap, the other half the padding before the line' );

		[ $first, , $last ] = $node['elements'];
		$first_props = $this->desktop_props( $first );
		$this->assertSame( '#123456', $first_props['border-color']['value'] );
		$this->assertSame( 2, $first_props['border-width']['value']['block-end']['value']['size'] );
		$this->assertSame( 10, $first_props['padding']['value']['block-end']['value']['size'] );
		$this->assertArrayNotHasKey( 'border-color', $this->desktop_props( $last ) );
	}

	public function test_map__button_with_an_icon_becomes_the_composite_icon_button() {
		$registry = Composite_Widgets_Module::get_active_registry();

		if ( ! $registry || ! $registry->get( Icon_Button::ID ) ) {
			$this->markTestSkipped( 'The composite Icon button is not registered' );
		}

		// Act.
		[ $node, $entry ] = $this->convert( 'button', [
			'text' => 'Go',
			'link' => [ 'url' => 'https://example.com' ],
			'selected_icon' => [ 'value' => 'fas fa-arrow-right', 'library' => 'fa-solid' ],
			'icon_align' => 'right',
			'icon_indent' => [ 'size' => 12, 'unit' => 'px' ],
			'size' => 'md',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'], wp_json_encode( $entry['notes'] ) );
		$this->assertSame( 'e-flexbox', $node['elType'] );
		$this->assertSame( 'root', $node['part'] );
		$this->assertSame( Icon_Button::ID, $node['widget']['id'] );
		$this->assertSame( [ 'icon_position' => 'right' ], $node['widget']['values']['presets'] );
		$this->assertSame( 'https://example.com', $node['settings']['link']['value']['destination']['value'] );

		[ $label, $icon_box ] = $node['elements'];
		$this->assertSame( [ 'label', 'icon_box' ], [ $label['part'], $icon_box['part'] ] );
		$this->assertTrue( $label['isLocked'] );
		$this->assertSame( 'Go', $label['settings']['paragraph']['value'] );
		$this->assertSame( 'icon', $icon_box['elements'][0]['part'] );
		$this->assertSame( 'e-svg', $icon_box['elements'][0]['widgetType'] );

		$props = $this->desktop_props( $node );
		$this->assertSame( 12, $props['gap']['value']['size'] );
		$this->assertSame( 16, $props['font-size']['value']['size'], 'The md size' );
	}

	public function test_map__social_icons_in_fixed_columns_become_a_grid() {
		if ( ! Conversion_Context::has_type( 'e-grid' ) ) {
			$this->markTestSkipped( 'The atomic grid is not registered' );
		}

		// Act.
		[ $node, $entry ] = $this->convert( 'social-icons', [
			'columns' => '2',
			'social_icon_list' => [
				[ '_id' => 'a', 'social_icon' => [ 'value' => 'fab fa-facebook', 'library' => 'fa-brands' ] ],
				[ '_id' => 'b', 'social_icon' => [ 'value' => 'fab fa-x-twitter', 'library' => 'fa-brands' ] ],
				[ '_id' => 'c', 'social_icon' => [ 'value' => 'fab fa-youtube', 'library' => 'fa-brands' ] ],
			],
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-grid', $node['elType'] );
		$props = $this->desktop_props( $node );
		$this->assertSame( 'repeat(2, auto)', $props['grid-template-columns']['value'] );
		$this->assertArrayNotHasKey( 'flex-direction', $props );
		$this->assertCount( 3, $node['elements'] );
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
			'menu-item-target' => '_blank',
			'menu-item-status' => 'publish',
		] );
		$child = wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Child',
			'menu-item-url' => 'https://example.com/child',
			'menu-item-parent-id' => $parent,
			'menu-item-status' => 'publish',
		] );
		wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Grandchild',
			'menu-item-url' => 'https://example.com/grandchild',
			'menu-item-parent-id' => $child,
			'menu-item-status' => 'publish',
		] );

		// Act.
		[ $node, $entry ] = $this->convert( 'nav-menu', [
			'menu' => (string) $menu_id,
			'layout' => 'horizontal',
		] );

		// Assert.
		$this->assertSame( 'e-menu', $node['elType'] );
		$this->assertContains( 'Sub-menu items deeper than one level moved up a level', $entry['notes'] );

		$items = $this->find( $node, 'e-menu-items' );
		$this->assertNotNull( $items );
		$this->assertCount( 1, $items['elements'], 'Only the top-level item is an entry' );
		$this->assertStringContainsString( '"Home"', wp_json_encode( $items['elements'][0] ) );

		$link = $this->find( $items['elements'][0], 'e-menu-item' )['settings']['link']['value'];
		$this->assertSame( 'https://example.com/', $link['destination']['value'] );
		$this->assertTrue( $link['isTargetBlank']['value'], 'The menu item opens in a new tab' );

		$submenu = $this->find( $items['elements'][0], 'e-menu-submenu' );

		$has_submenu_types = ! array_filter( Nav_Menu_Mapper::SUBMENU_TYPES, fn( $type ) => ! Conversion_Context::has_type( $type ) );

		if ( $has_submenu_types ) {
			// With Pro: the child is a sub-menu item behind a trigger.
			$this->assertSame( Conversion_Report::PARTIAL, $entry['status'], 'Only the deeper-level note' );
			$this->assertTrue( $items['elements'][0]['settings']['submenu']['value'] );
			$this->assertNotNull( $this->find( $items['elements'][0], 'e-menu-submenu-trigger' ) );
			$this->assertSame( [ 'Child', 'Grandchild' ], array_column( array_column( array_column( $submenu['elements'], 'settings' ), 'paragraph' ), 'value' ), 'The grandchild moved up under the top-level item' );
			$this->assertSame( 'https://example.com/child', $submenu['elements'][0]['settings']['link']['value']['destination']['value'] );
		} else {
			$this->assertContains( 'Sub-menu items were left out', $entry['notes'] );
			$this->assertNull( $submenu );
			$this->assertStringNotContainsString( '"Child"', wp_json_encode( $items['elements'][0] ) );
		}
	}

	public function test_map__nav_menu_with_a_parent_loop_shows_the_looped_items_at_the_top_level() {
		if ( ! Conversion_Context::has_type( 'e-menu' ) ) {
			$this->markTestSkipped( 'The atomic menu is not registered' );
		}

		// Arrange.
		$menu_id = wp_create_nav_menu( 'Converter loop menu ' . wp_generate_password( 6, false ) );
		wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Home',
			'menu-item-url' => 'https://example.com/',
			'menu-item-status' => 'publish',
		] );
		$first = wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'First',
			'menu-item-url' => 'https://example.com/first',
			'menu-item-status' => 'publish',
		] );
		$second = wp_update_nav_menu_item( $menu_id, 0, [
			'menu-item-title' => 'Second',
			'menu-item-url' => 'https://example.com/second',
			'menu-item-parent-id' => $first,
			'menu-item-status' => 'publish',
		] );
		// Corrupt data: the first item's parent is its own child.
		update_post_meta( $first, '_menu_item_menu_item_parent', (string) $second );

		// Act.
		[ $node ] = $this->convert( 'nav-menu', [
			'menu' => (string) $menu_id,
			'layout' => 'horizontal',
		] );

		// Assert.
		$items = $this->find( $node, 'e-menu-items' );
		$this->assertNotNull( $items );
		$titles = array_map( fn( $item ) => $this->find_widget( $item, 'e-paragraph' )['settings']['paragraph']['value'] ?? null, $items['elements'] );
		$this->assertSame( [ 'Home', 'First' ], $titles, 'The loop is cut at its first item, which is shown at the top level instead of hanging the conversion' );

		$has_submenu_types = ! array_filter( Nav_Menu_Mapper::SUBMENU_TYPES, fn( $type ) => ! Conversion_Context::has_type( $type ) );

		if ( $has_submenu_types ) {
			$this->assertStringContainsString( '"Second"', wp_json_encode( $items['elements'][1] ), 'The other looped item is kept under the first' );
		}
	}

	public function test_map__nav_menu_dropdown_styles_paint_the_collapsed_menu() {
		if ( ! Conversion_Context::has_type( 'e-menu' ) || ! $this->has_pro_widget( 'nav-menu' ) ) {
			$this->markTestSkipped( 'The legacy nav menu styles need Elementor Pro' );
		}

		// Act.
		[ $node, $entry ] = $this->convert( 'nav-menu', [
			'dropdown' => 'mobile',
			'background_color_dropdown_item' => '#111111',
			'color_dropdown_item' => '#eeeeee',
		] );

		// Assert.
		$this->assertNotContains( 'The dropdown (collapsed menu) styles were left out', $entry['notes'] );
		$items = $this->find( $node, 'e-menu-items' );
		$this->assertSame( '#111111', $this->breakpoint_props( $items, 'mobile' )['background']['value']['color']['value'] ?? null, wp_json_encode( [ $entry['notes'], $items['styles'] ] ) );
		$item = $this->find( $node, 'e-menu-item' );
		$this->assertSame( '#eeeeee', $this->breakpoint_props( $item, 'mobile' )['color']['value'] ?? null );
	}

	public function test_map__icon_box_with_a_p_title_is_body_text_and_an_empty_one_stays_legacy() {
		// Act.
		[ $node ] = $this->convert( 'icon-box', [
			'selected_icon' => [
				'value' => 'fas fa-star',
				'library' => 'fa-solid',
			],
			'title_text' => 'Plain',
			'title_size' => 'p',
			'description_text' => '',
		] );
		[ $empty, $entry ] = $this->convert( 'icon-box', [
			'selected_icon' => [
				'value' => '',
				'library' => '',
			],
			'title_text' => '',
			'description_text' => '',
		] );

		// Assert.
		$title = $this->find_widget( $node, 'e-paragraph' );
		$this->assertNotNull( $title, 'A p title is a paragraph, not an h3' );
		$this->assertSame( 'Plain', $title['settings']['paragraph']['value'] );
		$this->assertNull( $this->find_widget( $node, 'e-heading' ) );

		$this->assertSame( 'icon-box', $empty['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
	}

	public function test_map__testimonial_links_the_name_and_the_job() {
		// Act.
		[ $node ] = $this->convert( 'testimonial', [
			'testimonial_content' => 'Great',
			'testimonial_name' => 'Dana',
			'testimonial_job' => 'CEO',
			'link' => [ 'url' => 'https://example.com/dana' ],
		] );

		// Assert.
		$paragraphs = array_filter( $this->widgets( $node ), fn( $widget ) => 'e-paragraph' === $widget['widgetType'] );
		$linked = array_map( fn( $widget ) => $widget['settings']['link']['value']['destination']['value'] ?? null, array_values( $paragraphs ) );
		$this->assertSame( [ null, 'https://example.com/dana', 'https://example.com/dana' ], $linked, 'The quote has no link; the name and the job do' );
	}

	public function test_map__posts_become_a_collection_loop_bound_to_post_tags() {
		foreach ( Posts_Mapper::REQUIRED_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) || ! $this->has_pro_widget( 'posts' ) ) {
				$this->markTestSkipped( 'The posts widget and the atomic loop need Elementor Pro' );
			}
		}

		// Act.
		[ $node, $entry ] = $this->convert( 'posts', [
			'classic_columns' => '2',
			'classic_posts_per_page' => 4,
			'classic_title_tag' => 'h2',
			'classic_read_more_text' => 'Continue',
			'classic_meta_data' => [ 'date' ],
			'posts_orderby' => 'post_title',
			'posts_order' => 'asc',
		] );

		// Assert.
		$this->assertSame( 'e-collection-loop', $node['elType'] );
		$this->assertNotSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );

		$query = $node['settings']['query']['value'];
		$this->assertSame( 4, $query['posts_per_page']['value'] );
		$this->assertSame( 'post_title', $query['orderby']['value'] );
		$this->assertSame( 'asc', $query['order']['value'] );

		$layout = $this->find( $node, 'e-collection-loop-layout' );
		$this->assertSame( 'repeat(2, 1fr)', $this->desktop_props( $layout )['grid-template-columns']['value'] );
		$this->assertSame( 'repeat(2, 1fr)', $this->breakpoint_props( $layout, 'tablet' )['grid-template-columns']['value'] ?? null, 'Pro defaults to 2 columns on tablet' );
		$this->assertSame( 'repeat(1, 1fr)', $this->breakpoint_props( $layout, 'mobile' )['grid-template-columns']['value'] ?? null, 'Pro defaults to 1 column on mobile' );

		$item = $this->find( $node, 'e-collection-loop-item' );
		$widgets = array_column( $this->widgets( $item ), 'widgetType' );
		$this->assertSame( [ 'e-image', 'e-heading', 'e-paragraph', 'e-paragraph', 'e-paragraph' ], $widgets, 'Image, title, date, excerpt, read more' );

		$title = $this->find_widget( $item, 'e-heading' );
		$this->assertSame( 'h2', $title['settings']['tag']['value'] );
		$this->assertSame( 'post-title', $title['settings']['title']['value']['name'] );
		$this->assertSame( 'post-url', $title['settings']['link']['value']['destination']['value']['name'] );
		$this->assertSame( 'post-featured-image', $this->find_widget( $item, 'e-image' )['settings']['image']['value']['src']['value']['name'] );
		$this->assertSame( 'Continue', end( $this->widgets( $item ) )['settings']['paragraph']['value'] );
	}

	public function test_map__posts_cards_skin_with_a_side_image_lays_the_item_out_as_a_row() {
		foreach ( Posts_Mapper::REQUIRED_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) || ! $this->has_pro_widget( 'posts' ) ) {
				$this->markTestSkipped( 'The posts widget and the atomic loop need Elementor Pro' );
			}
		}

		// Act.
		[ $node, $entry ] = $this->convert( 'posts', [
			'_skin' => 'cards',
			'cards_columns' => '4',
			'cards_columns_tablet' => '3',
			'cards_thumbnail' => 'right',
			'cards_show_excerpt' => '',
			'cards_show_read_more' => '',
		] );

		// Assert.
		$this->assertSame( 'e-collection-loop', $node['elType'] );
		$this->assertContains( 'The card badge and avatar were left out', $entry['notes'] );

		$layout = $this->find( $node, 'e-collection-loop-layout' );
		$this->assertSame( 'repeat(4, 1fr)', $this->desktop_props( $layout )['grid-template-columns']['value'] );
		$this->assertSame( 'repeat(3, 1fr)', $this->breakpoint_props( $layout, 'tablet' )['grid-template-columns']['value'] ?? null, 'An explicit tablet column count wins over the default' );

		$item = $this->find( $node, 'e-collection-loop-item' );
		$this->assertSame( 'row-reverse', $this->desktop_props( $item )['flex-direction']['value'], 'The image sits on the right' );
		$this->assertSame( [ 'e-image', 'e-heading', 'e-paragraph', 'e-paragraph', 'e-paragraph' ], array_column( $this->widgets( $item ), 'widgetType' ), 'Image, title, date, separator, comments; no excerpt, no read more' );

		$margin = $this->desktop_props( $this->find_widget( $item, 'e-image' ) )['margin']['value'];
		$this->assertSame( 20, $margin['inline-start']['value']['size'], 'The gap faces the text on the left' );
		$this->assertArrayNotHasKey( 'inline-end', $margin );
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

	private function find_widget( array $node, string $widget_type ): ?array {
		foreach ( $this->widgets( $node ) as $widget ) {
			if ( $widget_type === $widget['widgetType'] ) {
				return $widget;
			}
		}

		return null;
	}

	/**
	 * @return array<int, array> every widget under the node, in document order.
	 */
	private function widgets( array $node ): array {
		$widgets = 'widget' === ( $node['elType'] ?? '' ) ? [ $node ] : [];

		foreach ( $node['elements'] ?? [] as $child ) {
			$widgets = array_merge( $widgets, $this->widgets( $child ) );
		}

		return $widgets;
	}

	private function desktop_props( array $node ): array {
		foreach ( $node['styles'] ?? [] as $style ) {
			foreach ( $style['variants'] as $variant ) {
				if ( 'desktop' === $variant['meta']['breakpoint'] && null === $variant['meta']['state'] ) {
					return $variant['props'];
				}
			}
		}

		return [];
	}

	/**
	 * Core registers a promotion placeholder for every Pro widget; only the real one renders style controls.
	 */
	private function has_pro_widget( string $type ): bool {
		$widget = Plugin::$instance->widgets_manager->get_widget_types( $type );

		return $widget && ! $widget instanceof Pro_Widget_Promotion;
	}

	private function breakpoint_props( array $node, string $breakpoint ): array {
		foreach ( $node['styles'] ?? [] as $style ) {
			foreach ( $style['variants'] as $variant ) {
				if ( $breakpoint === $variant['meta']['breakpoint'] && null === $variant['meta']['state'] ) {
					return $variant['props'];
				}
			}
		}

		return [];
	}

	private function state_props( array $node, string $state ): array {
		foreach ( $node['styles'] ?? [] as $style ) {
			foreach ( $style['variants'] as $variant ) {
				if ( 'desktop' === $variant['meta']['breakpoint'] && $state === $variant['meta']['state'] ) {
					return $variant['props'];
				}
			}
		}

		return [];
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
