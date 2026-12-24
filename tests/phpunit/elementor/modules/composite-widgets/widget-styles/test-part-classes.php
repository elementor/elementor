<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\CompositeWidgets\WidgetStyles\Part_Classes;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Class_Map;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Class_Names;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Definitions;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Part_Classes extends TestCase {
	const ICON_BUTTON_PATH = __DIR__ . '/../fixtures/icon-button.json';
	const ROOT_CLASS = Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root';
	const LABEL_OUTLINE_CLASS = Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label--button_style--outline';

	public function test_class_names__join_the_widget_part_preset_and_option() {
		// Act.
		$part_class = Widget_Style_Class_Names::get_part_class_name( Composite_Widget_Id::build( 'icon-button' ), 'root' );
		$option_class = Widget_Style_Class_Names::get_preset_option_class_name( Composite_Widget_Id::build( 'icon-button' ), 'label', 'button_style', 'outline' );

		// Assert.
		$this->assertSame( self::ROOT_CLASS, $part_class );
		$this->assertSame( self::LABEL_OUTLINE_CLASS, $option_class );
	}

	public function test_get__gives_each_part_its_default_then_the_active_option() {
		// Arrange.
		$marker = $this->marker_with_presets( [ 'button_style' => 'outline' ] );

		// Act.
		$classes = Part_Classes::get( $this->icon_button(), $marker );

		// Assert.
		$this->assertSame( [
			'root' => [ self::ROOT_CLASS, Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--outline' ],
			'label' => [ self::LABEL_OUTLINE_CLASS ],
		], $classes );
	}

	public function test_get_entries__records_the_source_preset_and_option_in_cascade_order() {
		// Arrange.
		$marker = $this->marker_with_presets( [ 'button_style' => 'outline' ] );

		// Act.
		$entries = Part_Classes::get_entries( $this->icon_button(), $marker );

		// Assert.
		$this->assertSame( [
			[
				'class' => self::ROOT_CLASS,
				'source' => 'default',
			],
			[
				'class' => Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--outline',
				'source' => 'preset',
				'preset' => 'button_style',
				'option' => 'outline',
			],
		], $entries['root'] );
		$this->assertSame( [
			[
				'class' => self::LABEL_OUTLINE_CLASS,
				'source' => 'preset',
				'preset' => 'button_style',
				'option' => 'outline',
			],
		], $entries['label'] );
	}

	public function test_get__falls_back_to_the_preset_default_for_a_missing_or_unknown_option() {
		// Arrange.
		$definition = $this->icon_button();

		// Act.
		$without_values = Part_Classes::get( $definition, [ 'id' => Composite_Widget_Id::build( 'icon-button' ), 'version' => 1 ] );
		$with_unknown_option = Part_Classes::get( $definition, $this->marker_with_presets( [ 'button_style' => 'removed' ] ) );

		// Assert.
		$this->assertSame( [ Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label--button_style--filled' ], $without_values['label'] );
		$this->assertSame( $without_values, $with_unknown_option );
	}

	public function test_class_map__lists_every_class_copies_can_render() {
		// Act.
		$map = Widget_Style_Class_Map::build( $this->icon_button() );

		// Assert.
		$this->assertSame( [ 'root' => self::ROOT_CLASS ], $map['defaults'] );
		$this->assertSame( [ 'filled', 'outline' ], array_keys( $map['presets']['button_style'] ) );
		$this->assertSame( self::LABEL_OUTLINE_CLASS, $map['presets']['button_style']['outline']['label'] );
	}

	public function test_get__adds_no_class_for_an_option_part_without_declarations() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] = [
			'root' => [ 'variants' => [] ],
			'label' => [
				'variants' => [
					[
						'meta' => [
							'breakpoint' => 'desktop',
							'state' => null,
						],
						'props' => [],
					],
				],
			],
		];

		// Act.
		$classes = Part_Classes::get( $definition, $this->marker_with_presets( [ 'button_style' => 'filled' ] ) );
		$styles = Widget_Style_Definitions::build( $definition );

		// Assert.
		$this->assertSame( [ 'root' => [ self::ROOT_CLASS ] ], $classes );
		$this->assertNotContains( Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--filled', array_column( $styles, 'id' ) );
	}

	public function test_get__adds_no_class_for_an_option_part_with_empty_custom_css() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] = [
			'root' => $this->custom_css_style( '' ),
			'label' => $this->custom_css_style( 'color: red;' ),
		];

		// Act.
		$classes = Part_Classes::get( $definition, $this->marker_with_presets( [ 'button_style' => 'filled' ] ) );
		$style_ids = array_column( Widget_Style_Definitions::build( $definition ), 'id' );

		// Assert.
		$this->assertSame( [ 'root' => [ self::ROOT_CLASS ], 'label' => [ Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label--button_style--filled' ] ], $classes );
		$this->assertNotContains( Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--filled', $style_ids );
	}

	public function test_get__keeps_the_class_of_an_option_part_that_only_has_custom_css() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['sections'][0]['fields'][0]['options'][0]['styles'] = [
			'root' => $this->custom_css_style( 'box-shadow: none;' ),
		];

		// Act.
		$classes = Part_Classes::get( $definition, $this->marker_with_presets( [ 'button_style' => 'filled' ] ) );

		// Assert.
		$this->assertSame( [ self::ROOT_CLASS, Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__root--button_style--filled' ], $classes['root'] );
	}

	public function test_get__adds_no_class_for_an_empty_default_part_and_keeps_the_others() {
		// Arrange.
		$definition = $this->icon_button();
		$definition['style']['defaults']['label'] = [ 'variants' => [] ];

		// Act.
		$map = Widget_Style_Class_Map::build( $definition );
		$style_ids = array_column( Widget_Style_Definitions::build( $definition ), 'id' );

		// Assert.
		$this->assertSame( [ 'root' => self::ROOT_CLASS ], $map['defaults'] );
		$this->assertNotContains( Composite_Widget_Id::CORE_CLASS_PREFIX . 'icon-button__label', $style_ids );
		$this->assertContains( self::ROOT_CLASS, $style_ids );
	}

	public function test_style_definitions__list_defaults_then_options_labeled_after_the_widget() {
		// Act.
		$styles = Widget_Style_Definitions::build( $this->icon_button() );

		// Assert.
		$this->assertSame( self::ROOT_CLASS, $styles[0]['id'] );
		$this->assertSame( 'Icon button', $styles[0]['label'] );
		$this->assertSame( 'class', $styles[0]['type'] );

		$outline_label = array_values( array_filter( $styles, fn ( $style ) => self::LABEL_OUTLINE_CLASS === $style['id'] ) );

		$this->assertSame( 'Icon button · Outline', $outline_label[0]['label'] );
	}

	public function test_preset_values__defaults_map_each_preset_to_its_default_option() {
		// Act.
		$defaults = Preset_Values::get_defaults( $this->icon_button() );

		// Assert.
		$this->assertSame( [ 'button_style' => 'filled' ], $defaults );
	}

	private function custom_css_style( string $raw ): array {
		return [
			'variants' => [
				[
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'props' => [],
					'custom_css' => [ 'raw' => $raw ],
				],
			],
		];
	}

	private function marker_with_presets( array $presets ): array {
		return [
			'id' => Composite_Widget_Id::build( 'icon-button' ),
			'version' => 1,
			'values' => [ 'presets' => $presets ],
		];
	}

	private function icon_button(): array {
		return json_decode( file_get_contents( self::ICON_BUTTON_PATH ), true );
	}
}
