<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Carousel_Builder;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Carousel_Mappers extends Elementor_Test_Base {
	const IMAGES = [
		[ 'url' => 'https://example.com/a.jpg' ],
		[ 'url' => 'https://example.com/b.jpg' ],
		[ 'url' => 'https://example.com/c.jpg' ],
	];

	/**
	 * The media carousel's repeater: one slide per image.
	 */
	const SLIDES = [
		[
			'_id' => 'a',
			'image' => [ 'url' => 'https://example.com/a.jpg' ],
		],
		[
			'_id' => 'b',
			'image' => [ 'url' => 'https://example.com/b.jpg' ],
		],
		[
			'_id' => 'c',
			'image' => [ 'url' => 'https://example.com/c.jpg' ],
		],
	];

	public function test_map__keeps_the_carousels_legacy_without_the_atomic_carousel() {
		if ( Carousel_Builder::is_available() ) {
			$this->markTestSkipped( 'The atomic carousel is registered' );
		}

		foreach ( [ 'image-carousel', 'media-carousel' ] as $type ) {
			// Act.
			[ $node, $entry ] = $this->convert( $type, [
				'carousel' => self::IMAGES,
				'slides' => self::SLIDES,
			] );

			// Assert.
			$this->assertSame( $type, $node['widgetType'] );
			$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
			$this->assertContains( 'The atomic carousel needs Elementor Pro', $entry['notes'] );
		}
	}

	public function test_map__image_carousel_becomes_an_atomic_carousel() {
		$this->require_carousel();

		// Act.
		[ $node, $entry ] = $this->convert( 'image-carousel', [
			'carousel' => self::IMAGES,
			'slides_to_show' => '2',
			'navigation' => 'both',
			'autoplay' => 'yes',
			'infinite' => 'yes',
			'speed' => 700,
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( Carousel_Builder::TYPE, $node['elType'] ?? $node['widgetType'] );
		$this->assertTrue( $node['settings']['autoplay']['value'] );
		$this->assertTrue( $node['settings']['loop']['value'] );
		$this->assertSame( 'dots', $node['settings']['pagination_type']['value'] );
		$this->assertSame( 'slide', $node['settings']['transition_type']['value'] );
		$this->assertSame( 700, $node['settings']['transition_speed']['value'] );

		$types = array_column( $node['elements'], 'elType' );
		$this->assertContains( 'e-carousel-viewport', $types );
		$this->assertContains( 'e-carousel-arrow-prev', $types );
		$this->assertContains( 'e-carousel-arrow-next', $types );
		$this->assertContains( 'e-carousel-pagination', $types );

		$slides = $this->viewport_slides( $node );
		$this->assertCount( 3, $slides );
		$this->assertSame( 'e-image', $slides[0]['elements'][0]['widgetType'] );
	}

	public function test_map__image_carousel_without_arrows_and_dots_has_no_controls() {
		$this->require_carousel();

		// Act.
		[ $node ] = $this->convert( 'image-carousel', [
			'carousel' => self::IMAGES,
			'navigation' => 'none',
			'slides_to_show' => '1',
			'effect' => 'fade',
		] );

		// Assert.
		$types = array_column( $node['elements'], 'elType' );
		$this->assertSame( [ 'e-carousel-viewport' ], $types );
		$this->assertSame( 'none', $node['settings']['pagination_type']['value'] );
		$this->assertSame( 'fade', $node['settings']['transition_type']['value'] );
	}

	public function test_map__media_carousel_keeps_the_other_skins_legacy() {
		$this->require_carousel();

		// Act.
		[ $node, $entry ] = $this->convert( 'media-carousel', [
			'slides' => self::SLIDES,
			'skin' => 'slideshow',
		] );

		// Assert.
		$this->assertSame( 'media-carousel', $node['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
		$this->assertContains( 'The "slideshow" skin has no atomic equivalent', $entry['notes'] );
	}

	public function test_map__media_carousel_becomes_an_atomic_carousel() {
		$this->require_carousel();

		// Act.
		[ $node, $entry ] = $this->convert( 'media-carousel', [
			'slides' => self::SLIDES,
			'skin' => 'carousel',
			'slides_per_view' => '3',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( Carousel_Builder::TYPE, $node['elType'] ?? $node['widgetType'] );
		$this->assertCount( 3, $this->viewport_slides( $node ) );
	}

	public function test_map__media_carousel_keeps_its_height_and_image_fit() {
		$this->require_carousel();

		// Act.
		[ $node ] = $this->convert( 'media-carousel', [
			'slides' => self::SLIDES,
			'skin' => 'carousel',
			'height' => [
				'size' => 300,
				'unit' => 'px',
			],
			'image_fit' => 'contain',
		] );

		// Assert.
		$image = $this->first_widget( $this->viewport_slides( $node )[0], 'e-image' );
		$this->assertNotNull( $image );
		$styles = wp_json_encode( $image['styles'] );
		$this->assertStringContainsString( 'contain', $styles, 'The image fit reaches object-fit' );
		$this->assertStringContainsString( '300px', $styles, 'The main swiper height sizes the image' );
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

	private function require_carousel(): void {
		if ( ! Carousel_Builder::is_available() ) {
			$this->markTestSkipped( 'The atomic carousel needs Elementor Pro' );
		}
	}

	private function convert( string $type, array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 'c1',
				'elType' => 'widget',
				'widgetType' => $type,
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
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
