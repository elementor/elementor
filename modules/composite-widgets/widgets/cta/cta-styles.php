<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Cta;

use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Flex_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Key_Value_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Selection_Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transition_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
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
 * The banner's default styles, presets and quick edits.
 *
 * Each prop of a part belongs to one preset: Size owns the content's padding and gap and the text sizes, Layout owns
 * where the parts sit, the image included. The text parts inherit the banner's color, so the site's heading and
 * paragraph colors don't override the banner's text color.
 */
class Cta_Styles {
	const DESKTOP = 'desktop';
	const TABLET = 'tablet';
	const MOBILE = 'mobile';

	const DARK = '#151412';
	const LIGHT = '#F7F6F2';
	const BUTTON_HOVER = '#3A3833';
	const INHERIT = 'inherit';
	const CURRENT_COLOR = 'currentColor';

	const TRANSITION_MS = 200;
	const PILL_RADIUS_PX = 999;
	const CENTERED_COPY_WIDTH_PX = 760;

	public static function add_to( Widget_Definition $definition ): void {
		foreach ( self::get_defaults() as $part => $style ) {
			$definition->default_style( $part, $style );
		}

		$definition
			->style_section(
				Style_Section::make( __( 'Layout', 'elementor' ) )
					->preset( self::layout_preset() )
					->preset( self::size_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Look', 'elementor' ) )
					->quick_edit( self::quick_edit( 'font-family', __( 'Font', 'elementor' ), [ 'root', 'title', 'button', 'second_button' ] ) )
					->quick_edit( self::quick_edit( 'border-radius', __( 'Corner radius', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'border-width', __( 'Border width', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'border-color', __( 'Border color', 'elementor' ), [ 'root' ] ) )
			)
			->style_section(
				Style_Section::make( __( 'Text', 'elementor' ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Title size', 'elementor' ), [ 'title' ] ) )
					->quick_edit( self::quick_edit( 'font-weight', __( 'Title weight', 'elementor' ), [ 'title' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Title color', 'elementor' ), [ 'title' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Text size', 'elementor' ), [ 'text' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Text color', 'elementor' ), [ 'label', 'text', 'item_text', 'note' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'List icon color', 'elementor' ), [ 'icon' ] ) )
			)
			->style_section(
				Style_Section::make( __( 'Buttons', 'elementor' ) )
					->preset( self::buttons_preset() )
					->quick_edit( self::quick_edit( 'border-radius', __( 'Button corner radius', 'elementor' ), [ 'button', 'second_button' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Button text size', 'elementor' ), [ 'button', 'second_button' ] ) )
			);
	}

	/**
	 * @return array<string, Style_Definition>
	 */
	private static function get_defaults(): array {
		return [
			'root' => self::style(
				[
					'width' => self::percent( 100 ),
					'min-width' => self::px( 0 ),
					'overflow' => self::string( 'hidden' ),
					'position' => self::string( 'relative' ),
					'color' => self::color( self::DARK ),
					'padding' => self::px( 0 ),
					'border-radius' => self::px( 28 ),
					'border-width' => self::px( 0 ),
					'border-color' => self::color( self::CURRENT_COLOR ),
					'border-style' => self::string( 'solid' ),
					'background' => self::background( self::LIGHT ),
					'display' => self::string( 'flex' ),
					'flex-direction' => self::string( 'row' ),
					'gap' => self::px( 0 ),
					'align-items' => self::string( 'stretch' ),
				],
				[ 'flex-direction' => self::string( 'column-reverse' ) ]
			),
			'content' => self::style(
				[
					'width' => self::auto(),
					'min-width' => self::px( 0 ),
					'padding' => self::padding( 80, 64 ),
					'display' => self::string( 'flex' ),
					'flex-direction' => self::string( 'column' ),
					'gap' => self::px( 32 ),
					'flex' => self::flex( 1, 1, self::percent( 50 ) ),
					'justify-content' => self::string( 'center' ),
					'align-items' => self::string( 'flex-start' ),
				],
				[
					'padding' => self::padding( 40, 24 ),
					'flex' => self::flex( 0, 1, self::auto() ),
				],
				[
					'padding' => self::padding( 56, 40 ),
					'gap' => self::px( 28 ),
				]
			),
			'copy' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'max-width' => self::px( 640 ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'column' ),
				'gap' => self::px( 16 ),
				'align-items' => self::string( 'flex-start' ),
			] ),
			'label' => self::style( [
				'max-width' => self::percent( 100 ),
				'color' => self::color( self::INHERIT ),
				'font-weight' => self::string( '600' ),
				'font-size' => self::px( 14 ),
				'line-height' => self::custom( '1.4' ),
				'margin' => self::px( 0 ),
				'opacity' => self::percent( 75 ),
			] ),
			'title' => self::style(
				[
					'max-width' => self::percent( 100 ),
					'font-weight' => self::string( '600' ),
					'font-size' => self::px( 48 ),
					'color' => self::color( self::INHERIT ),
					'letter-spacing' => self::em( -0.03 ),
					'line-height' => self::custom( '1.08' ),
					'margin' => self::px( 0 ),
				],
				[ 'font-size' => self::px( 34 ) ],
				[ 'font-size' => self::px( 42 ) ]
			),
			'text' => self::style(
				[
					'width' => self::percent( 100 ),
					'max-width' => self::px( 560 ),
					'color' => self::color( self::INHERIT ),
					'font-size' => self::px( 18 ),
					'line-height' => self::custom( '1.55' ),
					'margin' => self::px( 0 ),
					'opacity' => self::percent( 80 ),
				],
				[ 'font-size' => self::px( 17 ) ]
			),
			'list' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'padding' => self::px( 0 ),
				'margin' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'column' ),
				'gap' => self::px( 10 ),
				'align-items' => self::string( 'flex-start' ),
			] ),
			'item' => self::style( [
				'width' => self::auto(),
				'min-width' => self::px( 0 ),
				'max-width' => self::percent( 100 ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'row' ),
				'gap' => self::px( 10 ),
				'align-items' => self::string( 'flex-start' ),
			] ),
			'icon' => self::style( [
				'width' => self::px( 16 ),
				'height' => self::px( 16 ),
				'color' => self::color( self::INHERIT ),
				'margin' => Dimensions_Prop_Type::generate( [ 'block-start' => self::px( 4 ) ] ),
				'flex' => self::flex( 0, 0, self::auto() ),
			] ),
			'item_text' => self::style( [
				'min-width' => self::px( 0 ),
				'color' => self::color( self::INHERIT ),
				'font-size' => self::px( 16 ),
				'line-height' => self::custom( '1.5' ),
				'margin' => self::px( 0 ),
			] ),
			'act' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'column' ),
				'gap' => self::px( 18 ),
				'align-items' => self::string( 'flex-start' ),
			] ),
			'actions' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'row' ),
				'gap' => self::px( 12 ),
				'flex-wrap' => self::string( 'wrap' ),
				'align-items' => self::string( 'center' ),
			] ),
			'button' => self::button_style( self::LIGHT, 'transparent', self::DARK, self::DARK )
				->add_variant( self::state_variant( Style_States::HOVER, [ 'background' => self::background( self::BUTTON_HOVER ) ] ) ),
			'second_button' => self::button_style( self::INHERIT, self::CURRENT_COLOR, 'transparent', self::CURRENT_COLOR )
				->add_variant( self::state_variant( Style_States::HOVER, [ 'opacity' => self::percent( 70 ) ] ) ),
			'extra' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'color' => self::color( self::INHERIT ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'row' ),
				'gap' => self::px( 16 ),
				'flex-wrap' => self::string( 'wrap' ),
				'align-items' => self::string( 'center' ),
			] ),
			'note' => self::style( [
				'max-width' => self::percent( 100 ),
				'color' => self::color( self::INHERIT ),
				'font-size' => self::px( 14 ),
				'line-height' => self::custom( '1.5' ),
				'margin' => self::px( 0 ),
				'opacity' => self::percent( 75 ),
			] ),
			'media' => self::style(
				[
					'width' => self::auto(),
					'min-width' => self::px( 0 ),
					'min-height' => self::px( 460 ),
					'overflow' => self::string( 'hidden' ),
					'position' => self::string( 'relative' ),
					'padding' => self::px( 0 ),
					'display' => self::string( 'block' ),
					'flex' => self::flex( 1, 1, self::percent( 50 ) ),
				],
				[
					'width' => self::percent( 100 ),
					'height' => self::px( 240 ),
					'min-height' => self::px( 0 ),
					'flex' => self::flex( 0, 0, self::auto() ),
				]
			),
			'image' => self::style( array_merge(
				[
					'width' => self::percent( 100 ),
					'height' => self::percent( 100 ),
					'object-fit' => self::string( 'cover' ),
					'position' => self::string( 'absolute' ),
					'display' => self::string( 'block' ),
				],
				self::inset( self::px( 0 ) )
			) ),
			'badge' => self::style(
				[
					'width' => self::auto(),
					'max-width' => self::percent( 70 ),
					'position' => self::string( 'absolute' ),
					'inset-block-start' => self::px( 24 ),
					'inset-inline-end' => self::px( 24 ),
					'z-index' => Number_Prop_Type::generate( 2 ),
					'font-weight' => self::string( '600' ),
					'font-size' => self::px( 13 ),
					'color' => self::color( self::DARK ),
					'line-height' => self::custom( '1.3' ),
					'padding' => self::padding( 8, 14 ),
					'margin' => self::px( 0 ),
					'border-radius' => self::px( self::PILL_RADIUS_PX ),
					'background' => self::background( self::LIGHT ),
				],
				self::badge_inset( 16 ),
				self::badge_inset( 20 )
			),
		];
	}

	private static function badge_inset( int $px ): array {
		return [
			'inset-block-start' => self::px( $px ),
			'inset-inline-end' => self::px( $px ),
		];
	}

	private static function button_style( string $color, string $border_color, string $background, string $outline_color ): Style_Definition {
		return self::style( [
			'max-width' => self::percent( 100 ),
			'font-weight' => self::string( '600' ),
			'font-size' => self::px( 16 ),
			'color' => self::color( $color ),
			'line-height' => self::custom( '1.25' ),
			'text-align' => self::string( 'center' ),
			'text-decoration' => self::string( 'none' ),
			'padding' => self::padding( 15, 28 ),
			'border-radius' => self::px( self::PILL_RADIUS_PX ),
			'border-width' => self::px( 1 ),
			'border-color' => self::color( $border_color ),
			'border-style' => self::string( 'solid' ),
			'background' => self::background( $background ),
			'cursor' => self::string( 'pointer' ),
			'transition' => self::transition(),
			'display' => self::string( 'inline-block' ),
		] )->add_variant( self::state_variant( Style_States::FOCUS_VISIBLE, [
			'outline-width' => self::px( 2 ),
			'outline-style' => self::string( 'solid' ),
			'outline-color' => self::color( $outline_color ),
			'outline-offset' => self::px( 3 ),
		] ) );
	}

	private static function layout_preset(): Preset {
		return Preset::make( 'layout' )
			->label( __( 'Layout', 'elementor' ) )
			->default( 'image_end' )
			->options( [
				Preset_Option::make( 'image_end' )->label( __( 'Image at end', 'elementor' ) ),
				Preset_Option::make( 'image_start' )
					->label( __( 'Image at start', 'elementor' ) )
					->style( 'root', self::style(
						[ 'flex-direction' => self::string( 'row-reverse' ) ],
						[ 'flex-direction' => self::string( 'column-reverse' ) ]
					) ),
				self::with_centered_text(
					Preset_Option::make( 'image_top' )->label( __( 'Image on top', 'elementor' ) ),
					[
						'content' => [
							'flex' => self::flex( 0, 1, self::auto() ),
							'align-items' => self::string( 'center' ),
						],
					],
					[ 'content' => [ 'flex' => self::flex( 0, 1, self::auto() ) ] ]
				)
					->style( 'root', self::style(
						[ 'flex-direction' => self::string( 'column-reverse' ) ],
						[ 'flex-direction' => self::string( 'column-reverse' ) ]
					) )
					->style( 'media', self::style(
						[
							'width' => self::percent( 100 ),
							'min-height' => self::px( 200 ),
							'max-height' => self::px( 400 ),
							'aspect-ratio' => self::string( '3 / 1' ),
							'flex' => self::flex( 0, 0, self::auto() ),
						],
						[
							'width' => self::percent( 100 ),
							'min-height' => self::px( 0 ),
							'max-height' => self::custom( 'none' ),
							'aspect-ratio' => self::string( 'auto' ),
							'flex' => self::flex( 0, 0, self::auto() ),
						],
						[ 'max-height' => self::px( 320 ) ]
					) ),
				self::with_centered_text( Preset_Option::make( 'centered' )->label( __( 'Centered', 'elementor' ) ), [
					'content' => [ 'align-items' => self::string( 'center' ) ],
				] )
					->style( 'media', self::hidden() ),
				Preset_Option::make( 'side' )
					->label( __( 'Side by side', 'elementor' ) )
					->style( 'content', self::style(
						[
							'flex-direction' => self::string( 'row' ),
							'justify-content' => self::string( 'space-between' ),
							'align-items' => self::string( 'center' ),
						],
						[
							'flex-direction' => self::string( 'column' ),
							'align-items' => self::string( 'flex-start' ),
						]
					) )
					->style( 'copy', self::style(
						[
							'width' => self::auto(),
							'flex' => self::flex( 1, 1, self::percent( 0 ) ),
						],
						[
							'width' => self::percent( 100 ),
							'flex' => self::flex( 0, 0, self::auto() ),
						]
					) )
					->style( 'act', self::style(
						[
							'width' => self::auto(),
							'max-width' => self::percent( 50 ),
						],
						[
							'width' => self::percent( 100 ),
							'max-width' => self::percent( 100 ),
						]
					) )
					->style( 'media', self::hidden() ),
				self::image_background_option(),
			] );
	}

	private static function image_background_option(): Preset_Option {
		$extra = [
			'content' => [
				'position' => self::string( 'relative' ),
				'z-index' => Number_Prop_Type::generate( 1 ),
				'pointer-events' => self::string( 'none' ),
				'align-items' => self::string( 'center' ),
			],
			'copy' => [ 'pointer-events' => self::string( 'auto' ) ],
			'act' => [ 'pointer-events' => self::string( 'auto' ) ],
		];
		$extra_mobile = [ 'content' => [ 'flex' => self::flex( 1, 1, self::auto() ) ] ];

		return self::with_centered_text( Preset_Option::make( 'image_background' )->label( __( 'Image background', 'elementor' ) ), $extra, $extra_mobile )
			->style( 'root', self::style( [ 'min-height' => self::px( 640 ) ], [], [ 'min-height' => self::px( 560 ) ] ) )
			->style( 'media', self::style(
				array_merge(
					[
						'width' => self::auto(),
						'height' => self::auto(),
						'min-height' => self::px( 0 ),
						'position' => self::string( 'absolute' ),
					],
					self::inset( self::px( 0 ) )
				),
				[
					'width' => self::auto(),
					'height' => self::auto(),
					'min-height' => self::px( 0 ),
				]
			) )
			->style( 'image', self::style( [ 'opacity' => self::percent( 25 ) ] ) );
	}

	/**
	 * The centered layouts center the text, the list, the buttons, the slot and the note. `$extra` adds each part's own
	 * props, `$extra_mobile` its mobile ones.
	 *
	 * @param Preset_Option        $option
	 * @param array<string, array> $extra
	 * @param array<string, array> $extra_mobile
	 */
	private static function with_centered_text( Preset_Option $option, array $extra = [], array $extra_mobile = [] ): Preset_Option {
		$centered = [
			'copy' => [
				'max-width' => self::px( self::CENTERED_COPY_WIDTH_PX ),
				'text-align' => self::string( 'center' ),
				'align-items' => self::string( 'center' ),
			],
			'list' => [
				'width' => self::auto(),
				'flex-direction' => self::string( 'row' ),
				'gap' => self::px( 20 ),
				'flex-wrap' => self::string( 'wrap' ),
				'justify-content' => self::string( 'center' ),
			],
			'act' => [ 'align-items' => self::string( 'center' ) ],
			'actions' => [ 'justify-content' => self::string( 'center' ) ],
			'extra' => [ 'justify-content' => self::string( 'center' ) ],
			'note' => [ 'text-align' => self::string( 'center' ) ],
		];
		$centered_mobile = [
			'list' => [
				'flex-direction' => self::string( 'column' ),
				'align-items' => self::string( 'flex-start' ),
			],
		];

		$parts = array_unique( array_merge( array_keys( $extra ), array_keys( $centered ), array_keys( $extra_mobile ) ) );

		foreach ( $parts as $part ) {
			$option->style( $part, self::style(
				array_merge( $extra[ $part ] ?? [], $centered[ $part ] ?? [] ),
				array_merge( $extra_mobile[ $part ] ?? [], $centered_mobile[ $part ] ?? [] )
			) );
		}

		return $option;
	}

	private static function size_preset(): Preset {
		return Preset::make( 'size' )
			->label( __( 'Size', 'elementor' ) )
			->default( 'regular' )
			->options( [
				self::compact_size(),
				Preset_Option::make( 'regular' )->label( __( 'Regular', 'elementor' ) ),
				self::large_size(),
			] );
	}

	private static function compact_size(): Preset_Option {
		return Preset_Option::make( 'compact' )
			->label( __( 'Compact', 'elementor' ) )
			->style( 'content', self::style(
				[
					'padding' => self::padding( 44, 48 ),
					'gap' => self::px( 24 ),
				],
				[ 'padding' => self::padding( 32, 24 ) ],
				[
					'padding' => self::padding( 32, 32 ),
					'gap' => self::px( 22 ),
				]
			) )
			->style( 'title', self::style(
				[
					'font-size' => self::px( 32 ),
					'letter-spacing' => self::em( -0.02 ),
					'line-height' => self::custom( '1.15' ),
				],
				[ 'font-size' => self::px( 27 ) ],
				[ 'font-size' => self::px( 30 ) ]
			) )
			->style( 'text', self::style( [ 'font-size' => self::px( 16 ) ], [ 'font-size' => self::px( 16 ) ] ) );
	}

	private static function large_size(): Preset_Option {
		return Preset_Option::make( 'large' )
			->label( __( 'Large', 'elementor' ) )
			->style( 'content', self::style(
				[
					'padding' => self::padding( 120, 80 ),
					'gap' => self::px( 44 ),
				],
				[ 'padding' => self::padding( 56, 24 ) ],
				[
					'padding' => self::padding( 88, 56 ),
					'gap' => self::px( 32 ),
				]
			) )
			->style( 'title', self::style(
				[
					'font-size' => self::px( 72 ),
					'letter-spacing' => self::em( -0.04 ),
					'line-height' => self::custom( '1.02' ),
				],
				[ 'font-size' => self::px( 42 ) ],
				[ 'font-size' => self::px( 60 ) ]
			) )
			->style( 'text', self::style(
				[ 'font-size' => self::px( 21 ) ],
				[ 'font-size' => self::px( 18 ) ],
				[ 'font-size' => self::px( 20 ) ]
			) );
	}

	private static function buttons_preset(): Preset {
		return Preset::make( 'buttons' )
			->label( __( 'Style', 'elementor' ) )
			->default( 'outline' )
			->options( [
				Preset_Option::make( 'outline' )->label( __( 'Outline', 'elementor' ) ),
				Preset_Option::make( 'link' )
					->label( __( 'Text link', 'elementor' ) )
					->style( 'second_button', self::style( [
						'text-decoration' => self::string( 'underline' ),
						'padding' => Dimensions_Prop_Type::generate( [
							'inline-start' => self::px( 12 ),
							'inline-end' => self::px( 12 ),
						] ),
						'border-color' => self::color( 'transparent' ),
					] ) ),
				Preset_Option::make( 'stacked' )
					->label( __( 'Stacked', 'elementor' ) )
					->style( 'actions', self::style( [
						'max-width' => self::px( 360 ),
						'flex-direction' => self::string( 'column' ),
						'flex-wrap' => self::string( 'nowrap' ),
						'align-items' => self::string( 'stretch' ),
					] ) ),
			] );
	}

	private static function hidden(): Style_Definition {
		return self::style( [ 'display' => self::string( 'none' ) ] );
	}

	private static function transition(): array {
		return Transition_Prop_Type::generate( [
			Selection_Size_Prop_Type::generate( [
				'selection' => Key_Value_Prop_Type::generate( [
					'key' => self::string( 'All properties' ),
					'value' => self::string( 'all' ),
				] ),
				'size' => self::size( self::TRANSITION_MS, 'ms' ),
			] ),
		] );
	}

	private static function quick_edit( string $style_prop, string $label, array $targets ): Quick_Edit {
		return Quick_Edit::make( $style_prop )->label( $label )->targets( $targets );
	}

	/**
	 * Tablet values also apply on mobile, unless mobile has its own.
	 */
	private static function style( array $props, array $mobile_props = [], array $tablet_props = [] ): Style_Definition {
		$style = Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( $props )
		);

		if ( ! empty( $tablet_props ) ) {
			$style->add_variant( Style_Variant::make()->set_breakpoint( self::TABLET )->add_props( $tablet_props ) );
		}

		if ( ! empty( $mobile_props ) ) {
			$style->add_variant( Style_Variant::make()->set_breakpoint( self::MOBILE )->add_props( $mobile_props ) );
		}

		return $style;
	}

	private static function state_variant( string $state, array $props ): Style_Variant {
		return Style_Variant::make()->set_breakpoint( self::DESKTOP )->set_state( $state )->add_props( $props );
	}

	/**
	 * The same block padding top and bottom, and the same inline padding on both sides.
	 */
	private static function padding( int $block_px, int $inline_px ): array {
		return Dimensions_Prop_Type::generate( [
			'block-start' => self::px( $block_px ),
			'inline-end' => self::px( $inline_px ),
			'block-end' => self::px( $block_px ),
			'inline-start' => self::px( $inline_px ),
		] );
	}

	private static function inset( array $size ): array {
		return [
			'inset-block-start' => $size,
			'inset-inline-end' => $size,
			'inset-block-end' => $size,
			'inset-inline-start' => $size,
		];
	}

	/**
	 * @param int        $grow
	 * @param int        $shrink
	 * @param array|null $basis A size, or null for no basis.
	 */
	private static function flex( int $grow, int $shrink, ?array $basis ): array {
		return Flex_Prop_Type::generate( array_filter( [
			'flexGrow' => Number_Prop_Type::generate( $grow ),
			'flexShrink' => Number_Prop_Type::generate( $shrink ),
			'flexBasis' => $basis,
		] ) );
	}

	private static function string( string $value ): array {
		return String_Prop_Type::generate( $value );
	}

	private static function color( string $color ): array {
		return Color_Prop_Type::generate( $color );
	}

	private static function background( string $color ): array {
		return Background_Prop_Type::generate( [ 'color' => self::color( $color ) ] );
	}


	private static function px( int $size ): array {
		return self::size( $size, 'px' );
	}

	private static function percent( int $size ): array {
		return self::size( $size, '%' );
	}

	private static function em( float $size ): array {
		return self::size( $size, 'em' );
	}

	private static function auto(): array {
		return self::size( '', 'auto' );
	}

	private static function custom( string $value ): array {
		return self::size( $value, 'custom' );
	}

	/**
	 * @param int|float|string $size
	 */
	private static function size( $size, string $unit ): array {
		return Size_Prop_Type::generate( [
			'size' => $size,
			'unit' => $unit,
		] );
	}
}
