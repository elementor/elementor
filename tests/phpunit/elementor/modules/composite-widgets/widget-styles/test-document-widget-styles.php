<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Document_Widget_Styles;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Document_Widget_Styles extends TestCase {
	const WIDGET_ID = 'test/badge';
	const UNREGISTERED_WIDGET_ID = 'test/missing';

	public function test_get_widget_styles_by_element_id__indexes_every_part_of_every_registered_root() {
		// Arrange.
		$elements = [
			$this->root( 'outer', self::WIDGET_ID, [
				$this->part( 'outer-label', 'label' ),
				$this->part( 'outer-label-copy', 'label' ),
				$this->slot( 'outer-slot', [
					$this->root( 'inner', self::WIDGET_ID, [ $this->part( 'inner-label', 'label' ) ] ),
					$this->part( 'slot-content', 'label' ),
				] ),
			] ),
			$this->root( 'orphan', self::UNREGISTERED_WIDGET_ID, [ $this->part( 'orphan-label', 'label' ) ] ),
		];

		// Act.
		$styles = $this->make()->get_widget_styles_by_element_id( $elements );

		// Assert.
		$this->assertSame( [ 'outer-label', 'outer-label-copy', 'inner-label' ], array_keys( $styles ) );
		$this->assertSame( 'dark', $styles['outer-label'][1]['option'] );
		$this->assertSame( 'light', $styles['inner-label'][1]['option'] );
		$this->assertSame( $styles['outer-label'], $styles['outer-label-copy'] );
	}

	public function test_get_active_presets_by_root_id__resolves_each_registered_root_with_its_fallback() {
		// Arrange.
		$elements = [
			$this->root( 'outer', self::WIDGET_ID, [] ),
			$this->root( 'unknown-option', self::WIDGET_ID, [], 'removed' ),
			$this->root( 'orphan', self::UNREGISTERED_WIDGET_ID, [] ),
		];

		// Act.
		$presets = $this->make()->get_active_presets_by_root_id( $elements );

		// Assert.
		$this->assertSame( [
			'outer' => [ 'tone' => 'dark' ],
			'unknown-option' => [ 'tone' => 'light' ],
		], $presets );
	}

	private function make(): Document_Widget_Styles {
		$registry = $this->createMock( Widgets_Definitions_Registry::class );
		$registry->method( 'get' )->willReturnCallback( fn ( string $id ) => self::WIDGET_ID === $id ? $this->definition() : null );

		return new Document_Widget_Styles( $registry );
	}

	private function root( string $id, string $widget_id, array $children, ?string $tone = null ): array {
		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
				'values' => [ 'presets' => [ 'tone' => $tone ?? ( 'outer' === $id ? 'dark' : 'light' ) ] ],
			],
			'elements' => $children,
		];
	}

	private function part( string $id, string $part ): array {
		return [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => 'e-heading',
			'part' => $part,
			'elements' => [],
		];
	}

	private function slot( string $id, array $children ): array {
		return [
			'id' => $id,
			'elType' => 'e-flexbox',
			'part' => 'content',
			'slot' => true,
			'elements' => $children,
		];
	}

	private function definition(): array {
		return [
			'id' => self::WIDGET_ID,
			'style' => [
				'defaults' => [ 'label' => $this->style() ],
				'appearance' => [
					[
						'id' => 'tone',
						'label' => 'Tone',
						'default' => 'light',
						'options' => [
							[
								'id' => 'light',
								'label' => 'Light',
								'styles' => [ 'label' => $this->style() ],
							],
							[
								'id' => 'dark',
								'label' => 'Dark',
								'styles' => [ 'label' => $this->style() ],
							],
						],
					],
				],
			],
		];
	}

	private function style(): array {
		return [
			'variants' => [
				[
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'props' => [],
				],
			],
		];
	}
}
