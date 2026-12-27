<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Element_Mapper;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Legacy_Converter extends Elementor_Test_Base {
	private function widget( string $id, string $type, array $settings = [] ): array {
		return [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => $type,
			'settings' => $settings,
			'elements' => [],
		];
	}

	private function container( string $id, array $elements, array $settings = [] ): array {
		return [
			'id' => $id,
			'elType' => 'container',
			'settings' => $settings,
			'elements' => $elements,
		];
	}

	private function find( array $nodes, string $id ): ?array {
		foreach ( $nodes as $node ) {
			if ( $id === ( $node['id'] ?? null ) ) {
				return $node;
			}

			$found = $this->find( $node['elements'] ?? [], $id );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	private function statuses( array $report ): array {
		$statuses = [];

		foreach ( $report['entries'] as $entry ) {
			$statuses[ $entry['id'] ] = $entry['status'];
		}

		return $statuses;
	}

	public function test_convert__maps_a_container_and_its_widgets_to_atomic_elements() {
		// Arrange.
		$elements = [
			$this->container( 'c1', [
				$this->widget( 'h1', 'heading', [
					'title' => 'Hello',
					'header_size' => 'h3',
				] ),
				$this->widget( 'b1', 'button', [
					'text' => 'Go',
					'link' => [ 'url' => 'https://example.com' ],
				] ),
			] ),
		];

		// Act.
		$result = Legacy_Converter::make()->convert( $elements );

		// Assert.
		$this->assertSame( 'e-flexbox', $result['elements'][0]['elType'] );

		$heading = $this->find( $result['elements'], 'h1' );
		$this->assertSame( 'e-heading', $heading['widgetType'] );
		$this->assertSame( 'Hello', $heading['settings']['title']['value'] );
		$this->assertSame( 'h3', $heading['settings']['tag']['value'] );

		$button = $this->find( $result['elements'], 'b1' );
		$this->assertSame( 'e-button', $button['widgetType'] );
		$this->assertSame( 'https://example.com', $button['settings']['link']['value']['destination']['value'] );

		$this->assertSame( [
			'h1' => Conversion_Report::CONVERTED,
			'b1' => Conversion_Report::CONVERTED,
			'c1' => Conversion_Report::CONVERTED,
		], $this->statuses( $result['report'] ) );
	}

	public function test_convert__writes_legacy_styles_as_a_local_class() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->widget( 'h1', 'heading', [
				'title' => 'Hello',
				'title_color' => '#ff0000',
			] ),
		] );

		// Assert.
		$heading = $result['elements'][0];
		$style_id = $heading['settings']['classes']['value'][0];
		$props = $heading['styles'][ $style_id ]['variants'][0]['props'];

		$this->assertSame( '#ff0000', $props['color']['value'] );
	}

	public function test_get_legacy_types__lists_every_mapped_type() {
		// Act.
		$types = Legacy_Converter::make()->get_legacy_types();

		// Assert.
		foreach ( [ 'container', 'heading', 'form', 'toggle', 'video', 'nav-menu', 'testimonial-carousel' ] as $type ) {
			$this->assertContains( $type, $types );
		}
		$this->assertNotContains( 'star-rating', $types );
	}

	public function test_convert__keeps_an_element_without_a_mapper_and_reports_it() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->container( 'c1', [
				$this->widget( 'x1', 'star-rating' ),
			] ),
		] );

		// Assert.
		$kept = $this->find( $result['elements'], 'x1' );

		$this->assertSame( 'star-rating', $kept['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $this->statuses( $result['report'] )['x1'] );
	}

	public function test_convert__keeps_an_element_whose_mapper_throws_and_converts_its_children() {
		// Arrange.
		$throwing = new class() implements Element_Mapper {
			public function get_legacy_type(): string {
				return 'container';
			}

			public function map( array $node, array $children, Conversion_Context $context ): ?array {
				throw new \RuntimeException( 'Broken' );
			}
		};

		$converter = new Legacy_Converter( [ $throwing ] );

		// Act.
		$result = $converter->convert( [ $this->container( 'c1', [] ) ] );

		// Assert.
		$this->assertSame( 'container', $result['elements'][0]['elType'] );

		$entry = $result['report']['entries'][0];
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
		$this->assertSame( [ 'Conversion failed: Broken' ], $entry['notes'] );
	}

	public function test_convert__counts_every_status_in_the_report() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->widget( 'h1', 'heading', [ 'title' => 'Hello' ] ),
			$this->widget( 'x1', 'star-rating' ),
		] );

		// Assert.
		$this->assertSame( 2, $result['report']['total'] );
		$this->assertSame( 1, $result['report']['counts'][ Conversion_Report::CONVERTED ] );
		$this->assertSame( 1, $result['report']['counts'][ Conversion_Report::KEPT_LEGACY ] );
	}

	public function test_convert__keeps_a_container_link_and_drops_a_link_tag_without_one() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->container( 'c1', [], [
				'html_tag' => 'a',
				'link' => [
					'url' => 'https://example.com/page',
					'is_external' => 'on',
				],
			] ),
			$this->container( 'c2', [], [ 'html_tag' => 'a' ] ),
		] );

		// Assert.
		$linked = $this->find( $result['elements'], 'c1' );
		$this->assertSame( 'a', $linked['settings']['tag']['value'] );
		$this->assertSame( 'https://example.com/page', $linked['settings']['link']['value']['destination']['value'] );
		$this->assertTrue( $linked['settings']['link']['value']['isTargetBlank']['value'] );

		$plain = $this->find( $result['elements'], 'c2' );
		$this->assertSame( 'div', $plain['settings']['tag']['value'] );
		$this->assertArrayNotHasKey( 'link', $plain['settings'] );
	}

	/**
	 * The editor lists these children in the panel by `editor_settings.title`; an unnamed one shows as an empty row.
	 */
	public function test_convert__names_every_repeater_child_for_the_panel() {
		// Arrange.
		$elements = [
			$this->widget( 'il1', 'icon-list', [
				'icon_list' => [
					[
						'_id' => 'a',
						'text' => 'First <b>point</b>',
					],
					[
						'_id' => 'b',
						'text' => '',
					],
				],
			] ),
			$this->widget( 'ac1', 'accordion', [
				'tabs' => [
					[
						'_id' => 'a',
						'tab_title' => 'Question',
						'tab_content' => '<p>Answer</p>',
					],
					[
						'_id' => 'b',
						'tab_title' => '&nbsp;',
						'tab_content' => '<p>Answer</p>',
					],
				],
			] ),
			$this->widget( 'so1', 'social-icons', [
				'social_icon_list' => [
					[
						'_id' => 'a',
						'social_icon' => [
							'value' => 'fab fa-x-twitter',
							'library' => 'fa-brands',
						],
						'link' => [ 'url' => 'https://x.com/' ],
					],
				],
			] ),
		];

		foreach ( [ 'image-carousel', 'form', 'price-list', 'price-table' ] as $pro_widget ) {
			if ( Plugin::$instance->widgets_manager->get_widget_types( $pro_widget ) ) {
				$elements[] = $this->widget( $pro_widget, $pro_widget, self::PRO_REPEATER_SETTINGS[ $pro_widget ] );
			}
		}

		// Act.
		$result = Legacy_Converter::make()->convert( $elements );

		// Assert.
		$named = [];
		$unnamed = [];
		$walk = function ( array $nodes ) use ( &$walk, &$named, &$unnamed ) {
			foreach ( $nodes as $node ) {
				$type = $node['elType'] ?? '';

				if ( in_array( $type, self::REPEATER_CHILD_TYPES, true ) || ( 'e-flexbox' === $type && ! empty( $node['editor_settings']['title'] ) ) ) {
					$title = $node['editor_settings']['title'] ?? '';
					if ( '' === trim( $title ) ) {
						$unnamed[] = $type;
					} else {
						$named[] = $title;
					}
				}

				$walk( $node['elements'] ?? [] );
			}
		};
		$walk( $result['elements'] );

		$this->assertSame( [], $unnamed );
		$this->assertContains( 'First point', $named );
		$this->assertContains( 'List item 2', $named );
		$this->assertContains( 'Question', $named );
		$this->assertContains( 'Accordion Item 2', $named );
		$this->assertContains( 'Header', $named );
		$this->assertContains( 'Content', $named );

		$x = $this->find( $result['elements'], 'so1' )['elements'][0];
		$this->assertSame( 'X Twitter', $x['editor_settings']['title'] );
	}

	const REPEATER_CHILD_TYPES = [
		'e-list-item',
		'e-list-item-marker',
		'e-list-item-content',
		'e-accordion-item',
		'e-accordion-item-header',
		'e-accordion-item-content',
		'e-accordion-item-icon',
		'e-accordion-item-icon-open',
		'e-carousel-slide',
		'e-carousel-viewport',
		'e-carousel-container',
		'e-carousel-arrow-prev',
		'e-carousel-arrow-next',
		'e-carousel-pagination',
		'e-menu-entry',
		'e-tabs-menu',
		'e-tab',
		'e-tabs-content-area',
		'e-tab-content',
		'e-form-success-message',
		'e-form-error-message',
	];

	const PRO_REPEATER_SETTINGS = [
		'image-carousel' => [
			'carousel' => [
				[ 'url' => 'https://example.com/a.jpg' ],
				[ 'url' => 'https://example.com/b.jpg' ],
			],
			'navigation' => 'both',
		],
		'form' => [
			'form_fields' => [
				[
					'_id' => 'n',
					'custom_id' => 'name',
					'field_type' => 'text',
					'field_label' => 'Name',
				],
				[
					'_id' => 'e',
					'custom_id' => 'email',
					'field_type' => 'email',
					'field_label' => '',
				],
			],
		],
		'price-list' => [
			'price_list' => [
				[
					'_id' => 'a',
					'title' => 'Coffee',
					'price' => '$3',
				],
			],
		],
		'price-table' => [
			'heading' => 'Plan',
			'features_list' => [
				[
					'_id' => 'a',
					'item_text' => 'Benefit',
				],
			],
		],
	];

	public function test_convert__names_accordion_items_for_the_panel() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->widget( 'a1', 'accordion', [
				'tabs' => [
					[
						'_id' => 't1',
						'tab_title' => 'How much do your <b>services</b> cost?',
						'tab_content' => '<p>Answer</p>',
					],
				],
			] ),
		] );

		// Assert.
		$item = $result['elements'][0]['elements'][0];

		$this->assertSame( 'e-accordion-item', $item['elType'] );
		$this->assertSame( 'How much do your services cost?', $item['editor_settings']['title'] );
	}

	public function test_convert__draws_price_table_lines_with_dividers() {
		$this->require_pro_widget( 'price-table' );

		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->widget( 'p1', 'price-table', [
				'heading' => 'Membership',
				'features_list' => [
					[
						'_id' => 'f1',
						'item_text' => 'Benefit 01',
					],
					[
						'_id' => 'f2',
						'item_text' => 'Benefit 02',
					],
				],
			] ),
		] );

		// Assert.
		$this->assertContains( 'e-divider', $this->types( $result['elements'] ) );
	}

	public function test_convert__builds_no_empty_layout_elements() {
		// Arrange. Every mapper that builds containers, with the Pro ones where the suite has them.
		$elements = [
			$this->widget( 'i1', 'icon-box', [
				'title_text' => 'Fast',
				'description_text' => 'Very fast',
				'selected_icon' => [
					'value' => 'fas fa-star',
					'library' => 'fa-solid',
				],
			] ),
			$this->widget( 'i2', 'image-box', [
				'title_text' => 'Boxed',
				'image' => [ 'url' => 'https://example.com/a.jpg' ],
			] ),
			$this->widget( 't1', 'testimonial', [
				'testimonial_content' => 'Great',
				'testimonial_name' => 'Dana',
				'testimonial_job' => 'CEO',
			] ),
			$this->widget( 'd1', 'divider', [
				'width' => [
					'size' => 200,
					'unit' => 'px',
				],
				'_element_width' => 'initial',
				'_element_custom_width' => [
					'size' => 50,
					'unit' => '%',
				],
			] ),
			$this->widget( 'e1', 'text-editor', [ 'editor' => '<p>One</p><p>Two</p>' ] ),
			$this->widget( 'il1', 'icon-list', [
				'icon_list' => [
					[
						'_id' => 'a',
						'text' => 'First',
						'selected_icon' => [
							'value' => 'fas fa-check',
							'library' => 'fa-solid',
						],
					],
				],
			] ),
			$this->widget( 'so1', 'social-icons', [
				'social_icon_list' => [
					[
						'_id' => 'a',
						'social_icon' => [
							'value' => 'fab fa-facebook',
							'library' => 'fa-brands',
						],
						'link' => [ 'url' => 'https://facebook.com/' ],
					],
				],
			] ),
			$this->widget( 'ac1', 'accordion', [
				'tabs' => [
					[
						'_id' => 'a',
						'tab_title' => 'Question',
						'tab_content' => '<p>Answer</p>',
					],
				],
			] ),
			$this->widget( 's1', 'spacer', [] ),
		];

		foreach ( [ 'price-table', 'price-list' ] as $pro_widget ) {
			if ( ! Plugin::$instance->widgets_manager->get_widget_types( $pro_widget ) ) {
				continue;
			}

			$elements[] = $this->widget( 'p1', 'price-table', [
				'heading' => 'Membership',
				'features_list' => [
					[
						'_id' => 'f1',
						'item_text' => 'Benefit 01',
					],
					[
						'_id' => 'f2',
						'item_text' => 'Benefit 02',
					],
				],
			] );
			$elements[] = $this->widget( 'p2', 'price-table', [
				'heading' => 'No dividers',
				'list_divider' => '',
				'features_list' => [
					[
						'_id' => 'f1',
						'item_text' => 'Benefit 01',
					],
				],
			] );
			$elements[] = $this->widget( 'l1', 'price-list', [
				'price_list' => [
					[
						'_id' => 'i1',
						'title' => 'Coffee',
						'price' => '$3',
					],
				],
			] );
			break;
		}

		// Act.
		$result = Legacy_Converter::make()->convert( $elements );

		// Assert.
		$empty = [];
		$walk = function ( array $nodes ) use ( &$walk, &$empty ) {
			foreach ( $nodes as $node ) {
				if ( in_array( $node['elType'], [ 'e-div-block', 'e-flexbox' ], true ) && empty( $node['elements'] ) ) {
					$empty[] = $node['id'];
				}

				$walk( $node['elements'] ?? [] );
			}
		};
		$walk( $result['elements'] );

		$this->assertSame( [], $empty );
		// Atomic has no spacer, and an empty block in its place is a drop zone in the editor.
		$this->assertContains( 'spacer', $this->types( $result['elements'] ) );
	}

	public function test_convert__container_with_a_background_video_becomes_the_background_video_element() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->container( 'c1', [
				$this->widget( 'h1', 'heading', [ 'title' => 'Hello' ] ),
			], [
				'background_background' => 'video',
				'background_video_link' => 'https://example.com/clip.mp4',
				'background_video_start' => 3,
				'background_play_once' => 'yes',
			] ),
		] );

		// Assert.
		$root = $result['elements'][0];
		$this->assertSame( 'e-background-video', $root['elType'] );
		$this->assertSame( 'https://example.com/clip.mp4', $root['settings']['source']['value']['url']['value'] );
		$this->assertSame( 3, $root['settings']['start_time']['value'] );
		$this->assertFalse( $root['settings']['loop']['value'] );
		$this->assertTrue( $root['settings']['mute']['value'] );
		$this->assertFalse( $root['settings']['show_controls']['value'] );

		$content = $root['elements'][0];
		$this->assertSame( 'e-background-video-content', $content['elType'] );
		$this->assertSame( 'Content Area', $content['editor_settings']['title'] );
		$this->assertSame( 'e-heading', $content['elements'][0]['widgetType'] );
		$this->assertSame( 'column', $this->props( $content )['flex-direction']['value'] );

		$this->assertSame( Conversion_Report::PARTIAL, $this->statuses( $result['report'] )['c1'] );
		$this->assertSame( [ 'The background video also plays on mobile' ], $this->notes( $result['report'], 'c1' ) );
	}

	public function test_convert__youtube_background_video_stays_a_flexbox_with_a_note() {
		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->container( 'c1', [], [
				'background_background' => 'video',
				'background_video_link' => 'https://www.youtube.com/watch?v=abc',
			] ),
		] );

		// Assert.
		$this->assertSame( 'e-flexbox', $result['elements'][0]['elType'] );
		$this->assertContains( 'The background video was left out: the atomic background video plays only uploaded video files', $this->notes( $result['report'], 'c1' ) );
	}

	public function test_convert__container_with_a_background_slideshow_lays_a_fade_carousel_under_its_content() {
		if ( ! Conversion_Context::has_type( 'e-carousel' ) ) {
			$this->markTestSkipped( 'The atomic carousel needs Elementor Pro' );
		}

		// Act.
		$result = Legacy_Converter::make()->convert( [
			$this->container( 'c1', [
				$this->widget( 'h1', 'heading', [ 'title' => 'Hello' ] ),
			], [
				'content_width' => 'full',
				'background_background' => 'slideshow',
				'background_slideshow_gallery' => [
					[ 'url' => 'https://example.com/a.jpg' ],
					[ 'url' => 'https://example.com/b.jpg' ],
				],
				'background_slideshow_slide_duration' => 3000,
				'background_slideshow_background_position_tablet' => 'center right',
				'background_slideshow_ken_burns' => 'yes',
			] ),
		] );

		// Assert.
		$root = $result['elements'][0];
		$this->assertSame( 'e-flexbox', $root['elType'] );
		$this->assertSame( 'relative', $this->props( $root )['position']['value'] );
		$this->assertSame( 0, $this->props( $root )['z-index']['value'] );
		$this->assertSame( [ 'e-carousel', 'e-heading' ], array_map( fn( $child ) => $child['widgetType'] ?? $child['elType'], $root['elements'] ) );

		$carousel = $root['elements'][0];
		$this->assertSame( 'Background slideshow', $carousel['editor_settings']['title'] );
		$this->assertSame( 'fade', $carousel['settings']['transition_type']['value'] );
		$this->assertTrue( $carousel['settings']['autoplay']['value'] );
		$this->assertSame( 3000, $carousel['settings']['autoplay_delay']['value'] );
		$this->assertFalse( $carousel['settings']['pause_on_hover']['value'] );
		$this->assertSame( 'absolute', $this->props( $carousel )['position']['value'] );
		$this->assertSame( -1, $this->props( $carousel )['z-index']['value'] );

		$slides = $carousel['elements'][0]['elements'][0]['elements'];
		$this->assertSame( [ 'e-carousel-slide', 'e-carousel-slide' ], array_column( $slides, 'elType' ) );
		$slide_json = wp_json_encode( $slides[1]['styles'] );
		$this->assertStringContainsString( 'https://example.com/b.jpg', $slide_json );
		$this->assertStringContainsString( '"tablet"', $slide_json );

		$this->assertSame( [ 'The Ken Burns zoom of the background slideshow was left out' ], $this->notes( $result['report'], 'c1' ) );
	}

	private function notes( array $report, string $id ): array {
		foreach ( $report['entries'] as $entry ) {
			if ( $id === $entry['id'] ) {
				return $entry['notes'];
			}
		}

		return [];
	}

	/**
	 * The desktop props of the node's local class.
	 */
	private function props( array $node ): array {
		$style_id = $node['settings']['classes']['value'][0] ?? null;
		$variants = $style_id ? $node['styles'][ $style_id ]['variants'] : [];

		foreach ( $variants as $variant ) {
			if ( 'desktop' === $variant['meta']['breakpoint'] && null === $variant['meta']['state'] ) {
				return $variant['props'];
			}
		}

		return [];
	}

	private function require_pro_widget( string $type ): void {
		if ( ! Plugin::$instance->widgets_manager->get_widget_types( $type ) ) {
			$this->markTestSkipped( sprintf( 'The %s widget needs Elementor Pro', $type ) );
		}
	}

	private function types( array $nodes ): array {
		$types = [];

		foreach ( $nodes as $node ) {
			$types[] = $node['widgetType'] ?? $node['elType'];
			$types = array_merge( $types, $this->types( $node['elements'] ?? [] ) );
		}

		return $types;
	}
}
