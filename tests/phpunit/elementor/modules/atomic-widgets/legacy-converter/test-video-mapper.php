<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Video_Mapper extends Elementor_Test_Base {
	private function convert( array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 'v1',
				'elType' => 'widget',
				'widgetType' => 'video',
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
	}

	public function test_map__converts_a_youtube_video() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'youtube_url' => 'https://www.youtube.com/watch?v=XHOmBV4js_E',
			'autoplay' => 'yes',
			'start' => 5,
			'rel' => 'yes',
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-youtube', $node['widgetType'] );
		$this->assertSame( 'https://www.youtube.com/watch?v=XHOmBV4js_E', $node['settings']['source']['value'] );
		$this->assertTrue( $node['settings']['autoplay']['value'] );
		$this->assertSame( '5', $node['settings']['start']['value'] );
		$this->assertTrue( $node['settings']['rel']['value'] );
		$this->assertTrue( $node['settings']['player_controls']['value'] );
	}

	public function test_map__converts_a_self_hosted_video() {
		// Act.
		[ $node ] = $this->convert( [
			'video_type' => 'hosted',
			'insert_url' => 'yes',
			'external_url' => [ 'url' => 'https://example.com/video.mp4' ],
			'loop' => 'yes',
			'start' => 3,
		] );

		// Assert.
		$this->assertSame( 'e-self-hosted-video', $node['widgetType'] );
		$this->assertSame( 'https://example.com/video.mp4', $node['settings']['source']['value']['url']['value'] );
		$this->assertTrue( $node['settings']['loop']['value'] );
		$this->assertSame( 3, $node['settings']['start_time']['value'] );
	}

	public function test_map__converts_a_media_library_video_by_its_attachment_id() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'video_type' => 'hosted',
			'hosted_url' => [
				'id' => 123,
				'url' => 'https://example.com/uploads/video.mp4',
			],
		] );

		// Assert.
		$this->assertSame( Conversion_Report::CONVERTED, $entry['status'] );
		$this->assertSame( 'e-self-hosted-video', $node['widgetType'] );
		$source = $node['settings']['source']['value'];
		$this->assertSame( 123, $source['id']['value'] );
		$this->assertEmpty( $source['url'] ?? null, 'The source takes one of id / url; the URL is resolved from the id' );
	}

	public function test_map__keeps_a_video_with_an_image_overlay() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'youtube_url' => 'https://www.youtube.com/watch?v=XHOmBV4js_E',
			'show_image_overlay' => 'yes',
			'image_overlay' => [ 'url' => 'https://example.com/cover.jpg' ],
		] );

		// Assert.
		$this->assertSame( 'video', $node['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
	}

	public function test_map__keeps_a_vimeo_video() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'video_type' => 'vimeo',
			'vimeo_url' => 'https://vimeo.com/235215203',
		] );

		// Assert.
		$this->assertSame( 'video', $node['widgetType'] );
		$this->assertSame( [ 'Atomic has no Vimeo video widget' ], $entry['notes'] );
	}
}
