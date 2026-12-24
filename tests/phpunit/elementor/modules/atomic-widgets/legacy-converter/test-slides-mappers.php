<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Carousel_Builder;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Pro Slides and Testimonial Carousel widgets as the atomic carousel. Both need Pro, so without it the tests
 * skip.
 */
class Test_Slides_Mappers extends Elementor_Test_Base {
	const SLIDES = [
		[
			'_id' => 'a',
			'heading' => 'Welcome',
			'description' => 'To our studio',
			'button_text' => 'Book now',
			'link' => [ 'url' => 'https://example.com/book' ],
			'link_click' => 'button',
			'background_color' => '#112233',
			'background_image' => [ 'url' => 'https://example.com/a.jpg' ],
			'background_overlay' => 'yes',
			'background_overlay_color' => 'rgba(0,0,0,0.5)',
		],
		[
			'_id' => 'b',
			'heading' => '',
			'description' => 'Second slide',
			'button_text' => '',
			'link' => [ 'url' => 'https://example.com/second' ],
			'link_click' => 'slide',
			'background_color' => '#445566',
		],
	];

	const TESTIMONIALS = [
		[
			'_id' => 'a',
			'content' => 'Great service.',
			'image' => [ 'url' => 'https://example.com/jane.jpg' ],
			'name' => 'Jane Doe',
			'title' => 'CEO',
		],
		[
			'_id' => 'b',
			'content' => 'Would come again.',
			'image' => [ 'url' => '' ],
			'name' => 'John Roe',
			'title' => '',
		],
	];

	public function test_map__slides_become_a_carousel_with_one_styled_slide_per_item() {
		$this->require_pro_widget( 'slides' );

		// Act.
		[ $node, $entry ] = $this->convert( 'slides', [
			'slides' => self::SLIDES,
			'slides_title_tag' => 'h2',
			'navigation' => 'both',
		] );

		// Assert: converted, with notes on what has no atomic equivalent.
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'] );
		$this->assertSame( Carousel_Builder::TYPE, $node['elType'] );
		$this->assertContains( 'The content animation was left out', $entry['notes'] );
		$this->assertContains( 'The slide link covers the slide content', $entry['notes'] );

		$slides = $this->viewport_slides( $node );
		$this->assertSame( [ 'Welcome', 'Slide 2' ], array_map( fn( $slide ) => $slide['editor_settings']['title'], $slides ) );

		// Each slide paints its own background.
		$first = $this->desktop_props( $slides[0] );
		$this->assertArrayHasKey( 'background', $first );
		$this->assertNotEquals( $first['background'], $this->desktop_props( $slides[1] )['background'] );

		// The content box holds the heading, the description and the button.
		$contents = $slides[0]['elements'][0];
		$this->assertSame( 'e-flexbox', $contents['elType'] );
		$this->assertSame( [ 'e-heading', 'e-paragraph', 'e-button' ], array_map( fn( $child ) => $child['elType'] === 'widget' ? $child['widgetType'] : $child['elType'], $contents['elements'] ) );
		$this->assertSame( 'h2', $contents['elements'][0]['settings']['tag']['value'] );
		$this->assertSame( 'https://example.com/book', $contents['elements'][2]['settings']['link']['value']['destination']['value'] );
		$this->assertArrayNotHasKey( 'link', $contents['settings'] );

		// The second slide's link is on the slide, so it goes on the content box.
		$second = $slides[1]['elements'][0];
		$this->assertSame( 'https://example.com/second', $second['settings']['link']['value']['destination']['value'] );
		$this->assertSame( [ 'e-paragraph' ], array_column( $second['elements'], 'widgetType' ) );

		$types = array_column( $node['elements'], 'elType' );
		$this->assertContains( 'e-carousel-arrow-prev', $types );
		$this->assertContains( 'e-carousel-pagination', $types );
	}

	public function test_map__slides_keep_a_slides_own_button_colors_on_hover_and_report_a_link_with_no_content() {
		$this->require_pro_widget( 'slides' );

		// Act.
		[ $node, $entry ] = $this->convert( 'slides', [
			'slides' => [
				[
					'_id' => 'c',
					'heading' => 'Custom',
					'button_text' => 'Go',
					'custom_style' => 'yes',
					'content_color' => '#123456',
				],
				[
					'_id' => 'd',
					'heading' => '',
					'description' => '',
					'button_text' => '',
					'link' => [ 'url' => 'https://example.com/nowhere' ],
					'link_click' => 'slide',
				],
			],
		] );

		// Assert.
		$slides = $this->viewport_slides( $node );
		$this->assertCount( 2, $slides );

		$button = $this->first_widget( $slides[0], 'e-button' );
		$this->assertNotNull( $button );
		$this->assertSame( '#123456', $this->desktop_props( $button )['color']['value'] ?? null );
		$this->assertSame( '#123456', $this->hover_props( $button )['color']['value'] ?? null, 'The hover keeps the slide\'s own color, not the widget default' );

		$this->assertSame( [], $slides[1]['elements'], 'No empty content box for the link' );
		$this->assertContains( 'The slide link was left out: the slide has no content', $entry['notes'] );
		$this->assertNotContains( 'The slide link covers the slide content', $entry['notes'] );
	}

	public function test_map__testimonial_carousel_keeps_a_slide_with_only_a_title() {
		$this->require_pro_widget( 'testimonial-carousel' );

		// Act.
		[ $node ] = $this->convert( 'testimonial-carousel', [
			'slides' => [
				[
					'_id' => 'a',
					'content' => '',
					'name' => '',
					'title' => 'Anonymous reviewer',
				],
				[
					'_id' => 'b',
					'content' => '',
					'name' => '',
					'title' => '',
					'image' => [ 'id' => 123 ],
				],
			],
		] );

		// Assert.
		$this->assertCount( 2, $this->viewport_slides( $node ), 'A title alone, or a picture by its id alone, is a testimonial' );
	}

	public function test_map__testimonial_carousel_becomes_a_carousel_of_testimonials() {
		$this->require_pro_widget( 'testimonial-carousel' );

		// Act.
		[ $node, $entry ] = $this->convert( 'testimonial-carousel', [
			'slides' => self::TESTIMONIALS,
			'layout' => 'image_inline',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( Carousel_Builder::TYPE, $node['elType'] );

		$slides = $this->viewport_slides( $node );
		$this->assertSame( [ 'Jane Doe', 'John Roe' ], array_map( fn( $slide ) => $slide['editor_settings']['title'], $slides ) );

		$testimonial = $slides[0]['elements'][0];
		$this->assertSame( 'e-flexbox', $testimonial['elType'] );
		$this->assertSame( 'e-paragraph', $testimonial['elements'][0]['widgetType'] );
		$this->assertSame( 'Great service.', $testimonial['elements'][0]['settings']['paragraph']['value'] );

		$footer = $testimonial['elements'][1];
		$this->assertSame( 'e-flexbox', $footer['elType'] );
		$this->assertSame( 'e-image', $footer['elements'][0]['widgetType'] );
		$cite = $footer['elements'][1];
		$this->assertSame( 'e-div-block', $cite['elType'] );
		$this->assertSame( [ 'Jane Doe', 'CEO' ], array_map( fn( $line ) => $line['settings']['paragraph']['value'], $cite['elements'] ) );

		// No picture and no title: just the name.
		$second_footer = $slides[1]['elements'][0]['elements'][1];
		$this->assertSame( [ 'e-div-block' ], array_column( $second_footer['elements'], 'elType' ) );
		$this->assertCount( 1, $second_footer['elements'][0]['elements'] );
	}

	public function test_map__testimonial_carousel_with_the_image_above_puts_the_picture_first_and_the_cite_under_the_quote() {
		$this->require_pro_widget( 'testimonial-carousel' );

		// Act.
		[ $node ] = $this->convert( 'testimonial-carousel', [
			'slides' => self::TESTIMONIALS,
			'layout' => 'image_above',
		] );

		// Assert.
		$testimonial = $this->viewport_slides( $node )[0]['elements'][0];
		[ $footer, $quote ] = $testimonial['elements'];
		$this->assertSame( [ 'e-image' ], array_column( $footer['elements'], 'widgetType' ) );
		$this->assertSame( 'e-flexbox', $quote['elType'] );
		$this->assertSame( 'e-paragraph', $quote['elements'][0]['widgetType'] );
		$this->assertSame( 'e-div-block', $quote['elements'][1]['elType'] );
		$this->assertSame( 'Jane Doe', $quote['elements'][1]['elements'][0]['settings']['paragraph']['value'] );
	}

	public function test_map__keeps_the_widgets_legacy_without_the_atomic_carousel() {
		if ( Carousel_Builder::is_available() ) {
			$this->markTestSkipped( 'The atomic carousel is registered' );
		}

		foreach ( [ 'slides', 'testimonial-carousel' ] as $type ) {
			// Act.
			[ $node, $entry ] = $this->convert( $type, [ 'slides' => self::SLIDES ] );

			// Assert.
			$this->assertSame( $type, $node['widgetType'] );
			$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
		}
	}

	private function require_pro_widget( string $type ): void {
		if ( ! Carousel_Builder::is_available() || ! Plugin::$instance->widgets_manager->get_widget_types( $type ) ) {
			$this->markTestSkipped( 'The atomic carousel and the ' . $type . ' widget need Elementor Pro' );
		}
	}

	private function convert( string $type, array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 's1',
				'elType' => 'widget',
				'widgetType' => $type,
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
	}

	private function hover_props( array $node ): array {
		foreach ( $node['styles'] ?? [] as $style ) {
			foreach ( $style['variants'] as $variant ) {
				if ( 'desktop' === $variant['meta']['breakpoint'] && 'hover' === $variant['meta']['state'] ) {
					return $variant['props'];
				}
			}
		}

		return [];
	}

	private function first_widget( array $node, string $widget_type ): ?array {
		if ( $widget_type === ( $node['widgetType'] ?? '' ) ) {
			return $node;
		}

		foreach ( $node['elements'] ?? [] as $child ) {
			$found = $this->first_widget( $child, $widget_type );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	private function desktop_props( array $node ): array {
		foreach ( reset( $node['styles'] )['variants'] as $variant ) {
			if ( 'desktop' === ( $variant['meta']['breakpoint'] ?? 'desktop' ) && empty( $variant['meta']['state'] ) ) {
				return $variant['props'];
			}
		}

		return [];
	}

	private function viewport_slides( array $node ): array {
		foreach ( $node['elements'] as $child ) {
			if ( 'e-carousel-viewport' === $child['elType'] ) {
				return $child['elements'][0]['elements'];
			}
		}

		return [];
	}
}
