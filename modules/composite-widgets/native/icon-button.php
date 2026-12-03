<?php

namespace Elementor\Modules\CompositeWidgets\Native;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Icon_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset_Option;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Quick_Edit;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Style_Section;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A button whose root is the link, with a label and an icon. Every look is a preset, so it looks finished on drop.
 * `schema/examples/icon-button.json` is this definition's parity fixture: change both together.
 */
class Icon_Button {
	const ID = 'elementor/icon-button';
	const DESKTOP = 'desktop';
	const INK = '#18181B';
	const PAPER = '#FFFFFF';
	const TRANSPARENT = 'transparent';
	const BOXED_ICON_BACKGROUND = 'color-mix(in srgb, currentColor 18%, transparent)';
	const DEFAULT_ICON = 'fa-solid fa-arrow-right';
	const DEFAULT_ICON_LIBRARY = 'fa-solid';
	const FONT_WEIGHT = '600';
	const GAP_PX = 8;
	const OUTLINE_PX = 1.5;
	const PADDING_BLOCK_EM = 0.85;
	const PADDING_INLINE_EM = 1.5;
	const BOXED_ICON_PADDING_EM = 0.4;
	const PILL_RADIUS_PX = 999;

	/**
	 * Shape option => [ root radius, icon box radius ], in px.
	 */
	const SHAPES = [
		'square' => [ 0, 0 ],
		'rounded' => [ 10, 6 ],
		'pill' => [ self::PILL_RADIUS_PX, self::PILL_RADIUS_PX ],
	];

	/**
	 * Size option => [ font size, icon size ], in px. Padding is in em, so a size keeps each look's proportions.
	 */
	const SIZES = [
		's' => [ 13, 14 ],
		'm' => [ 15, 16 ],
		'l' => [ 18, 20 ],
	];

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( __( 'Icon button', 'elementor' ) )
			->icon( 'eicon-button' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() )
			->default_style( 'root', self::root_default_style() )
			->default_style( 'label', self::style( [ 'font-weight' => String_Prop_Type::generate( self::FONT_WEIGHT ) ] ) )
			->default_style( 'icon_box', self::icon_box_default_style() )
			->style_section(
				Style_Section::make( __( 'Button', 'elementor' ) )->fields( [
					self::look_preset(),
					self::shape_preset(),
					self::size_preset(),
				] )
			)
			->style_section(
				Style_Section::make( __( 'Icon', 'elementor' ) )->fields( [
					self::icon_look_preset(),
					self::icon_position_preset(),
					Quick_Edit::make( 'gap' )->label( __( 'Gap', 'elementor' ) )->targets( [ 'root' ] ),
				] )
			);
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [
				'link' => Link_Prop_Type::generate( [
					'destination' => Url_Prop_Type::generate( '#' ),
					'isTargetBlank' => Boolean_Prop_Type::generate( false ),
				] ),
			] )
			->children( [
				Widget_Builder::make( 'e-paragraph' )
					->part( 'label' )
					->settings( [ 'paragraph' => Escaped_Html_Prop_Type::generate( __( 'Get started', 'elementor' ) ) ] )
					->build(),
				Element_Builder::make( 'e-flexbox' )
					->part( 'icon_box' )
					->children( [
						Widget_Builder::make( 'e-svg' )
							->part( 'icon' )
							->settings( [
								'svg' => Icon_Prop_Type::generate( [
									'value' => String_Prop_Type::generate( self::DEFAULT_ICON ),
									'library' => String_Prop_Type::generate( self::DEFAULT_ICON_LIBRARY ),
								] ),
							] )
							->build(),
					] )
					->build(),
			] )
			->build();
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					[
						'label' => __( 'Label', 'elementor' ),
						'target' => [
							'part' => 'label',
							'prop' => 'paragraph',
						],
					],
					[
						'label' => __( 'Icon', 'elementor' ),
						'target' => [
							'part' => 'icon',
							'prop' => 'svg',
						],
						'removable' => [ 'part' => 'icon_box' ],
					],
				],
			],
		];
	}

	private static function root_default_style(): Style_Definition {
		return self::style( [
			'flex-direction' => String_Prop_Type::generate( 'row' ),
			'justify-content' => String_Prop_Type::generate( 'center' ),
			'align-items' => String_Prop_Type::generate( 'center' ),
			'gap' => self::px( self::GAP_PX ),
			'border-style' => String_Prop_Type::generate( 'solid' ),
			'border-width' => self::px( 0 ),
		] );
	}

	private static function icon_box_default_style(): Style_Definition {
		return self::style( [
			'flex-direction' => String_Prop_Type::generate( 'row' ),
			'justify-content' => String_Prop_Type::generate( 'center' ),
			'align-items' => String_Prop_Type::generate( 'center' ),
		] );
	}

	private static function look_preset(): Preset {
		$padding = self::padding( self::PADDING_BLOCK_EM, self::PADDING_INLINE_EM );

		return Preset::make( 'look' )
			->label( __( 'Look', 'elementor' ) )
			->default( 'filled' )
			->options( [
				Preset_Option::make( 'filled' )
					->label( __( 'Filled', 'elementor' ) )
					->style( 'root', self::style( [
						'background' => self::background( self::INK ),
						'color' => Color_Prop_Type::generate( self::PAPER ),
						'padding' => $padding,
					] ) )
					->style( 'label', self::color_style( self::PAPER ) ),
				Preset_Option::make( 'outlined' )
					->label( __( 'Outlined', 'elementor' ) )
					->style( 'root', self::style( [
						'background' => self::background( self::TRANSPARENT ),
						'color' => Color_Prop_Type::generate( self::INK ),
						'padding' => $padding,
						'border-width' => self::px( self::OUTLINE_PX ),
						'border-color' => Color_Prop_Type::generate( self::INK ),
					] ) )
					->style( 'label', self::color_style( self::INK ) ),
				Preset_Option::make( 'text' )
					->label( __( 'Text', 'elementor' ) )
					->style( 'root', self::style( [
						'background' => self::background( self::TRANSPARENT ),
						'color' => Color_Prop_Type::generate( self::INK ),
						'padding' => self::px( 0 ),
					] ) )
					->style( 'label', self::color_style( self::INK ) ),
			] );
	}

	private static function shape_preset(): Preset {
		$labels = [
			'square' => __( 'Square', 'elementor' ),
			'rounded' => __( 'Rounded', 'elementor' ),
			'pill' => __( 'Pill', 'elementor' ),
		];

		$options = [];

		foreach ( self::SHAPES as $id => [ $root_radius, $icon_box_radius ] ) {
			$options[] = Preset_Option::make( $id )
				->label( $labels[ $id ] )
				->style( 'root', self::style( [ 'border-radius' => self::px( $root_radius ) ] ) )
				->style( 'icon_box', self::style( [ 'border-radius' => self::px( $icon_box_radius ) ] ) );
		}

		return Preset::make( 'shape' )
			->label( __( 'Shape', 'elementor' ) )
			->default( 'rounded' )
			->options( $options );
	}

	private static function size_preset(): Preset {
		$options = [];

		foreach ( self::SIZES as $id => [ $font_size, $icon_size ] ) {
			$icon_dimensions = self::style( [
				'width' => self::px( $icon_size ),
				'height' => self::px( $icon_size ),
			] );

			$options[] = Preset_Option::make( $id )
				->label( strtoupper( $id ) )
				->style( 'root', self::style( [ 'font-size' => self::px( $font_size ) ] ) )
				->style( 'label', self::style( [ 'font-size' => self::px( $font_size ) ] ) )
				->style( 'icon', $icon_dimensions );
		}

		return Preset::make( 'size' )
			->label( __( 'Size', 'elementor' ) )
			->default( 'm' )
			->options( $options );
	}

	private static function icon_look_preset(): Preset {
		return Preset::make( 'icon_look' )
			->label( __( 'Look', 'elementor' ) )
			->default( 'plain' )
			->options( [
				Preset_Option::make( 'plain' )
					->label( __( 'Plain', 'elementor' ) )
					->style( 'icon_box', self::style( [ 'padding' => self::px( 0 ) ] ) ),
				Preset_Option::make( 'boxed' )
					->label( __( 'Boxed', 'elementor' ) )
					->style( 'icon_box', self::style( [
						'background' => self::background( self::BOXED_ICON_BACKGROUND ),
						'padding' => self::em( self::BOXED_ICON_PADDING_EM ),
					] ) ),
			] );
	}

	private static function icon_position_preset(): Preset {
		return Preset::make( 'icon_position' )
			->label( __( 'Position', 'elementor' ) )
			->default( 'right' )
			->options( [
				Preset_Option::make( 'left' )
					->label( __( 'Left', 'elementor' ) )
					->style( 'root', self::style( [ 'flex-direction' => String_Prop_Type::generate( 'row-reverse' ) ] ) ),
				Preset_Option::make( 'right' )
					->label( __( 'Right', 'elementor' ) )
					->style( 'root', self::style( [ 'flex-direction' => String_Prop_Type::generate( 'row' ) ] ) ),
			] );
	}

	private static function style( array $props ): Style_Definition {
		return Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( $props )
		);
	}

	private static function color_style( string $color ): Style_Definition {
		return self::style( [ 'color' => Color_Prop_Type::generate( $color ) ] );
	}

	private static function background( string $color ): array {
		return Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( $color ) ] );
	}

	private static function padding( $block_em, $inline_em ): array {
		return Dimensions_Prop_Type::generate( [
			'block-start' => self::em( $block_em ),
			'inline-end' => self::em( $inline_em ),
			'block-end' => self::em( $block_em ),
			'inline-start' => self::em( $inline_em ),
		] );
	}

	/**
	 * @param int|float $size
	 */
	private static function px( $size ): array {
		return Size_Prop_Type::generate( [
			'size' => $size,
			'unit' => 'px',
		] );
	}

	/**
	 * @param int|float $size
	 */
	private static function em( $size ): array {
		return Size_Prop_Type::generate( [
			'size' => $size,
			'unit' => 'em',
		] );
	}
}
