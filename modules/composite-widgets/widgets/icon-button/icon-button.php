<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Icon_Button;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Font_Family_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Icon_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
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
 * A `<button>` root (an `<a>` once a link is set) with a label and an icon. Colors are inherited, so it follows
 * the page until the user styles it.
 */
class Icon_Button {
	const ID = 'elementor/core/icon-button';
	const KEYWORDS = [ 'button', 'icon', 'cta', 'link', 'click' ];
	const DESKTOP = 'desktop';
	const INHERIT = 'inherit';
	const CURRENT_COLOR = 'currentColor';
	const TRANSPARENT = 'transparent';
	const FIT_CONTENT = 'fit-content';
	const DEFAULT_ICON = 'fa-solid fa-arrow-right';
	const DEFAULT_ICON_LIBRARY = 'fa-solid';
	const GAP_PX = 8;
	const BORDER_PX = 1;
	const RADIUS_PX = 6;
	const PADDING_BLOCK_EM = 0.5;
	const PADDING_INLINE_EM = 1;
	const ICON_SIZE_EM = 1;

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( __( 'Icon button', 'elementor' ) )
			->description( __( 'Button with a text label and an icon.', 'elementor' ) )
			->icon( 'eicon-icon-button' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() )
			->interactions( self::interactions() )
			->default_style( 'root', self::root_default_style() )
			->default_style( 'label', self::style( [ 'color' => Color_Prop_Type::generate( self::INHERIT ) ] ) )
			->default_style( 'icon_box', self::icon_box_default_style() )
			->default_style( 'icon', self::icon_default_style() )
			->style_section(
				Style_Section::make( __( 'Icon', 'elementor' ) )
					->preset( self::icon_position_preset() )
					->quick_edit( Quick_Edit::make( 'gap' )->label( __( 'Gap', 'elementor' ) )->targets( [ 'root' ] ) )
			);
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [ 'tag' => Html_Tag_Prop_Type::generate( 'button' ) ] )
			->children( [
				Widget_Builder::make( 'e-paragraph' )
					->part( 'label' )
					->settings( [
						'paragraph' => Escaped_Html_Prop_Type::generate( __( 'Get started', 'elementor' ) ),
						'tag' => String_Prop_Type::generate( 'span' ),
					] )
					->build(),
				Element_Builder::make( 'e-flexbox' )
					->part( 'icon_box' )
					->settings( [ 'tag' => Html_Tag_Prop_Type::generate( 'span' ) ] )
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

	private static function interactions(): array {
		return [
			'sections' => [
				[
					'section' => __( 'Content', 'elementor' ),
					'fields' => [
						[
							'label' => __( 'Label', 'elementor' ),
							'target' => [ 'part' => 'label' ],
						],
						[
							'label' => __( 'Icon', 'elementor' ),
							'target' => [ 'part' => 'icon' ],
						],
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
			'width' => self::fit_content(),
			'padding' => self::padding( self::PADDING_BLOCK_EM, self::PADDING_INLINE_EM ),
			'background' => Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( self::TRANSPARENT ) ] ),
			'color' => Color_Prop_Type::generate( self::INHERIT ),
			'border-style' => String_Prop_Type::generate( 'solid' ),
			'border-width' => self::px( self::BORDER_PX ),
			'border-color' => Color_Prop_Type::generate( self::CURRENT_COLOR ),
			'border-radius' => self::px( self::RADIUS_PX ),
			'font-family' => Font_Family_Prop_Type::generate( self::INHERIT ),
			'cursor' => String_Prop_Type::generate( 'pointer' ),
		] );
	}

	private static function icon_box_default_style(): Style_Definition {
		return self::style( [
			'flex-direction' => String_Prop_Type::generate( 'row' ),
			'justify-content' => String_Prop_Type::generate( 'center' ),
			'align-items' => String_Prop_Type::generate( 'center' ),
			'width' => self::fit_content(),
			'padding' => self::px( 0 ),
		] );
	}

	private static function icon_default_style(): Style_Definition {
		return self::style( [
			'width' => self::em( self::ICON_SIZE_EM ),
			'height' => self::em( self::ICON_SIZE_EM ),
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

	private static function fit_content(): array {
		return Size_Prop_Type::generate( [
			'size' => self::FIT_CONTENT,
			'unit' => 'custom',
		] );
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
