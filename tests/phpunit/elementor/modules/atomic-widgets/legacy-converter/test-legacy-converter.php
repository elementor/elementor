<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Element_Mapper;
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

}
