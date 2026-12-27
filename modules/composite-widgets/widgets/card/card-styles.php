<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Card;

use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Box_Shadow_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Flex_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Key_Value_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Selection_Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Shadow_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Move_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Scale_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Transform_Functions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Transform_Prop_Type;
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
 * The card's default styles, presets and quick edits.
 *
 * The Hover preset decides what moves. Lift is a normal hover style of the card. Zoom moves the image while the card is
 * hovered, which styles can't express, so it uses the `e--root-hovered` state that the card's handler sets on the image.
 */
class Card_Styles {
	const DESKTOP = 'desktop';
	const MOBILE = 'mobile';

	const STACKED_WIDTH_PX = 420;
	const SIDE_WIDTH_PX = 760;
	const SIDE_MEDIA_PERCENT = 42;

	const TRANSITION_MS = 400;
	const LIFT_PX = -8;
	const ZOOM_SCALE = 1.06;

	const DARK = '#111827';
	const WHITE = '#ffffff';
	const INHERIT = 'inherit';

	public static function add_to( Widget_Definition $definition ): void {
		foreach ( self::get_defaults() as $part => $style ) {
			$definition->default_style( $part, $style );
		}

		$definition
			->style_section(
				Style_Section::make( __( 'Presets', 'elementor' ) )
					->preset( self::layout_preset() )
					->preset( self::ratio_preset() )
					->preset( self::look_preset() )
					->preset( self::align_preset() )
					->preset( self::hover_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Quick access', 'elementor' ) )
					->quick_edit( self::quick_edit( 'gap', __( 'Gap', 'elementor' ), [ 'body' ] ) )
					->quick_edit( self::quick_edit( 'border-radius', __( 'Corner radius', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Title size', 'elementor' ), [ 'title' ] ) )
					->quick_edit( self::quick_edit( 'font-family', __( 'Title font', 'elementor' ), [ 'title' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Text size', 'elementor' ), [ 'text' ] ) )
					->quick_edit( self::quick_edit( 'font-family', __( 'Text font', 'elementor' ), [ 'label', 'text', 'button', 'extra' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Text color', 'elementor' ), [ 'body' ] ) )
			);
	}

	/**
	 * @return array<string, Style_Definition>
	 */
	private static function get_defaults(): array {
		return [
			'root' => self::root_style(),
			'media' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'overflow' => self::string( 'hidden' ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'block' ),
				'flex' => Flex_Prop_Type::generate( [ 'flexShrink' => Number_Prop_Type::generate( 0 ) ] ),
			] ),
			'image' => self::image_style(),
			'body' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'position' => self::string( 'static' ),
				'padding' => self::px( 24 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'column' ),
				'gap' => self::px( 12 ),
				'flex' => Flex_Prop_Type::generate( [ 'flexGrow' => Number_Prop_Type::generate( 1 ) ] ),
			] ),
			// These inherit from `body`, which the "Text color" quick edit sets, over the site's own heading and paragraph colors.
			'label' => self::style( [
				'color' => Color_Prop_Type::generate( self::INHERIT ),
				'font-weight' => self::string( '600' ),
				'font-size' => self::px( 12 ),
				'letter-spacing' => self::size( 0.08, 'em' ),
				'line-height' => self::custom_size( '1.4' ),
				'text-transform' => self::string( 'uppercase' ),
				'opacity' => self::percent( 70 ),
			] ),
			'title' => self::style( [
				'color' => Color_Prop_Type::generate( self::INHERIT ),
				'font-weight' => self::string( '700' ),
				'font-size' => self::px( 22 ),
				'line-height' => self::custom_size( '1.3' ),
			] ),
			'text' => self::style( [
				'color' => Color_Prop_Type::generate( self::INHERIT ),
				'font-size' => self::px( 16 ),
				'line-height' => self::custom_size( '1.6' ),
				'opacity' => self::percent( 80 ),
			] ),
			'extra' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'flex' ),
				'flex-direction' => self::string( 'column' ),
				'gap' => self::px( 8 ),
			] ),
			'button' => self::style( [
				'font-weight' => self::string( '600' ),
				'font-size' => self::px( 15 ),
				'color' => Color_Prop_Type::generate( self::WHITE ),
				'line-height' => self::custom_size( '1.3' ),
				'text-align' => self::string( 'center' ),
				'padding' => Dimensions_Prop_Type::generate( [
					'block-start' => self::px( 12 ),
					'inline-end' => self::px( 20 ),
					'block-end' => self::px( 12 ),
					'inline-start' => self::px( 20 ),
				] ),
				'border-radius' => self::px( 8 ),
				'background' => self::background( self::DARK ),
				'display' => self::string( 'inline-block' ),
				'align-self' => self::string( 'flex-start' ),
				// Keeps the buttons of cards in a row on one line, whatever the length of their texts.
				'margin' => Dimensions_Prop_Type::generate( [ 'block-start' => self::auto() ] ),
			] ),
		];
	}

	private static function root_style(): Style_Definition {
		return self::style( [
			'width' => self::percent( 100 ),
			'min-width' => self::px( 0 ),
			'max-width' => self::px( self::STACKED_WIDTH_PX ),
			'overflow' => self::string( 'hidden' ),
			'position' => self::string( 'relative' ),
			'color' => Color_Prop_Type::generate( self::DARK ),
			'padding' => self::px( 0 ),
			'border-radius' => self::px( 16 ),
			'border-width' => self::px( 1 ),
			'border-color' => Color_Prop_Type::generate( '#e5e7eb' ),
			'border-style' => self::string( 'solid' ),
			'background' => self::background( self::WHITE ),
			'display' => self::string( 'flex' ),
			'flex-direction' => self::string( 'column' ),
			'gap' => self::px( 0 ),
		] );
	}

	private static function image_style(): Style_Definition {
		return self::style( [
			'width' => self::percent( 100 ),
			'height' => self::auto(),
			'aspect-ratio' => self::string( '3 / 2' ),
			'object-fit' => self::string( 'cover' ),
			'display' => self::string( 'block' ),
		] );
	}

	private static function layout_preset(): Preset {
		return Preset::make( 'layout' )
			->label( __( 'Layout', 'elementor' ) )
			->default( 'top' )
			->options( [
				Preset_Option::make( 'top' )->label( __( 'Image top', 'elementor' ) ),
				Preset_Option::make( 'bottom' )
					->label( __( 'Image bottom', 'elementor' ) )
					->style( 'root', self::style( [ 'flex-direction' => self::string( 'column-reverse' ) ] ) ),
				self::side_layout( 'start', __( 'Image start', 'elementor' ), 'row' ),
				self::side_layout( 'end', __( 'Image end', 'elementor' ), 'row-reverse' ),
			] );
	}

	private static function side_layout( string $id, string $label, string $direction ): Preset_Option {
		return Preset_Option::make( $id )
			->label( $label )
			->style( 'root', self::style(
				[
					'max-width' => self::px( self::SIDE_WIDTH_PX ),
					'flex-direction' => self::string( $direction ),
				],
				[
					'max-width' => self::px( self::STACKED_WIDTH_PX ),
					'flex-direction' => self::string( 'column' ),
				]
			) )
			->style( 'media', self::style(
				[ 'width' => self::percent( self::SIDE_MEDIA_PERCENT ) ],
				[ 'width' => self::percent( 100 ) ]
			) )
			->style( 'image', self::style(
				[ 'height' => self::percent( 100 ) ],
				[ 'height' => self::auto() ]
			) );
	}

	private static function ratio_preset(): Preset {
		return Preset::make( 'ratio' )
			->label( __( 'Image ratio', 'elementor' ) )
			->default( 'landscape' )
			->options( [
				Preset_Option::make( 'landscape' )->label( __( 'Landscape', 'elementor' ) ),
				self::ratio_option( 'wide', __( 'Wide', 'elementor' ), '16 / 9' ),
				self::ratio_option( 'square', __( 'Square', 'elementor' ), '1 / 1' ),
				self::ratio_option( 'portrait', __( 'Portrait', 'elementor' ), '4 / 5' ),
				self::ratio_option( 'original', __( 'Original', 'elementor' ), 'auto' ),
			] );
	}

	private static function ratio_option( string $id, string $label, string $ratio ): Preset_Option {
		return Preset_Option::make( $id )
			->label( $label )
			->style( 'image', self::style( [ 'aspect-ratio' => self::string( $ratio ) ] ) );
	}

	private static function align_preset(): Preset {
		return Preset::make( 'align' )
			->label( __( 'Alignment', 'elementor' ) )
			->default( 'start' )
			->options( [
				Preset_Option::make( 'start' )->label( __( 'Start', 'elementor' ) ),
				self::align_option( 'center', __( 'Center', 'elementor' ), 'center', 'center' ),
				self::align_option( 'end', __( 'End', 'elementor' ), 'end', 'flex-end' ),
			] );
	}

	private static function align_option( string $id, string $label, string $text_align, string $flex_align ): Preset_Option {
		return Preset_Option::make( $id )
			->label( $label )
			->style( 'body', self::style( [ 'text-align' => self::string( $text_align ) ] ) )
			->style( 'extra', self::style( [ 'align-items' => self::string( $flex_align ) ] ) )
			->style( 'button', self::style( [ 'align-self' => self::string( $flex_align ) ] ) );
	}

	private static function look_preset(): Preset {
		return Preset::make( 'look' )
			->label( __( 'Look', 'elementor' ) )
			->default( 'outlined' )
			->options( [
				Preset_Option::make( 'outlined' )->label( __( 'Outlined', 'elementor' ) ),
				Preset_Option::make( 'plain' )
					->label( __( 'Plain', 'elementor' ) )
					->style( 'root', self::borderless( [ 'background' => self::background( 'transparent' ) ] ) )
					->style( 'media', self::style( [ 'border-radius' => self::custom_size( self::INHERIT ) ] ) ),
				Preset_Option::make( 'raised' )
					->label( __( 'Raised', 'elementor' ) )
					->style( 'root', self::borderless( [ 'box-shadow' => self::raised_shadow() ] ) ),
			] );
	}

	private static function hover_preset(): Preset {
		return Preset::make( 'hover' )
			->label( __( 'Hover', 'elementor' ) )
			->default( 'zoom' )
			->options( [
				Preset_Option::make( 'none' )->label( __( 'None', 'elementor' ) ),
				Preset_Option::make( 'lift' )
					->label( __( 'Lift', 'elementor' ) )
					->style( 'root', self::moving_style()->add_variant(
						self::transform_variant( Style_States::HOVER, Transform_Move_Prop_Type::generate( [
							'x' => self::px( 0 ),
							'y' => self::px( self::LIFT_PX ),
							'z' => self::px( 0 ),
						] ) )
					) ),
				Preset_Option::make( 'zoom' )
					->label( __( 'Zoom image', 'elementor' ) )
					->style( 'image', self::moving_style()->add_variant(
						self::transform_variant( Style_States::ROOT_HOVERED, Transform_Scale_Prop_Type::generate( [
							'x' => Number_Prop_Type::generate( self::ZOOM_SCALE ),
							'y' => Number_Prop_Type::generate( self::ZOOM_SCALE ),
							'z' => Number_Prop_Type::generate( 1 ),
						] ) )
					) ),
				// Follows the pointer, so the handler moves the card. It finds the effect by this option's class on the root.
				Preset_Option::make( 'tilt' )
					->label( __( 'Tilt', 'elementor' ) )
					->style( 'root', self::moving_style() ),
			] );
	}

	private static function moving_style(): Style_Definition {
		return self::style( [ 'transition' => self::transition() ] );
	}

	private static function borderless( array $props ): Style_Definition {
		return self::style( array_merge( [ 'border-width' => self::px( 0 ) ], $props ) );
	}

	private static function raised_shadow(): array {
		return Box_Shadow_Prop_Type::generate( [
			Shadow_Prop_Type::generate( [
				'hOffset' => self::px( 0 ),
				'vOffset' => self::px( 12 ),
				'blur' => self::px( 32 ),
				'spread' => self::px( 0 ),
				'color' => Color_Prop_Type::generate( 'rgba(15,23,42,0.14)' ),
			] ),
		] );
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

	private static function transform_variant( string $state, array $transform_function ): Style_Variant {
		return Style_Variant::make()
			->set_breakpoint( self::DESKTOP )
			->set_state( $state )
			->add_prop( 'transform', Transform_Prop_Type::generate( [
				'transform-functions' => Transform_Functions_Prop_Type::generate( [ $transform_function ] ),
			] ) );
	}

	private static function quick_edit( string $style_prop, string $label, array $targets ): Quick_Edit {
		return Quick_Edit::make( $style_prop )->label( $label )->targets( $targets );
	}

	private static function style( array $props, array $mobile_props = [] ): Style_Definition {
		$style = Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( $props )
		);

		if ( ! empty( $mobile_props ) ) {
			$style->add_variant( Style_Variant::make()->set_breakpoint( self::MOBILE )->add_props( $mobile_props ) );
		}

		return $style;
	}

	private static function string( string $value ): array {
		return String_Prop_Type::generate( $value );
	}

	private static function background( string $color ): array {
		return Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( $color ) ] );
	}

	private static function px( int $size ): array {
		return self::size( $size, 'px' );
	}

	private static function percent( int $size ): array {
		return self::size( $size, '%' );
	}

	private static function auto(): array {
		return self::size( '', 'auto' );
	}

	private static function custom_size( string $value ): array {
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
