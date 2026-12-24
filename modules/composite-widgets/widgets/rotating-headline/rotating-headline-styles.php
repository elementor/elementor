<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline;

use Elementor\Modules\AtomicWidgets\PropTypes\Background_Gradient_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Border_Width_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Stop_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Flex_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Gradient_Color_Stop_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Layout_Direction_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Span_Prop_Type;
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
 * The headline's default styles, presets and quick edits, as props only.
 *
 * Every word sits in the same grid cell and is see-through until the handler gives it the `e--current` state, so the
 * words never show on top of each other before the handler runs. The "Longest word" option is also read by the
 * handler, from its class on the `words` part.
 */
class Rotating_Headline_Styles {
	const DESKTOP = 'desktop';
	const MOBILE = 'mobile';

	const SPACE_PRESET = 'space';
	const SPACE_LONGEST = 'longest';

	const TEXT_COLOR = '#151412';
	const HIGHLIGHT_COLOR = '#6D28D9';
	const INHERIT = 'inherit';
	const TRANSPARENT = 'transparent';
	const MARKER_COLOR = 'color-mix(in srgb, currentColor 22%, transparent)';
	const PILL_COLOR = 'color-mix(in srgb, currentColor 13%, transparent)';

	public static function add_to( Widget_Definition $definition ): void {
		foreach ( self::get_defaults() as $part => $style ) {
			$definition->default_style( $part, $style );
		}

		$definition
			->style_section(
				Style_Section::make( __( 'Layout', 'elementor' ) )
					->preset( self::layout_preset() )
					->preset( self::space_preset() )
					->preset( self::align_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Look', 'elementor' ) )
					->preset( self::size_preset() )
					->preset( self::highlight_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Quick access', 'elementor' ) )
					->quick_edit( self::quick_edit( 'font-family', __( 'Font', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Size', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'font-weight', __( 'Weight', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'letter-spacing', __( 'Letter spacing', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'line-height', __( 'Line height', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Text color', 'elementor' ), [ 'root' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Highlight color', 'elementor' ), [ 'words' ] ) )
					->quick_edit( self::quick_edit( 'border-color', __( 'Underline color', 'elementor' ), [ 'words' ] ) )
			);
	}

	/**
	 * @return array<string, Style_Definition>
	 */
	private static function get_defaults(): array {
		$text = self::style( [ 'align-self' => self::string( 'baseline' ) ] );

		return [
			'root' => self::style(
				[
					'width' => self::percent( 100 ),
					'min-width' => self::px( 0 ),
					'font-weight' => self::string( '700' ),
					'font-size' => self::px( 64 ),
					'color' => Color_Prop_Type::generate( self::TEXT_COLOR ),
					'letter-spacing' => self::em( -0.03 ),
					'line-height' => self::custom_size( '1.1' ),
					'text-align' => self::string( 'start' ),
					'padding' => self::px( 0 ),
					'display' => self::string( 'flex' ),
					'flex-direction' => self::string( 'row' ),
					'flex-wrap' => self::string( 'wrap' ),
					'justify-content' => self::string( 'flex-start' ),
					'gap' => Layout_Direction_Prop_Type::generate( [
						'column' => self::em( 0.25 ),
						'row' => self::px( 0 ),
					] ),
				],
				[ 'font-size' => self::px( 40 ) ]
			),
			'before' => $text,
			'after' => $text,
			'words' => self::style( [
				'width' => self::auto(),
				'min-width' => self::px( 0 ),
				'max-width' => self::percent( 100 ),
				'position' => self::string( 'relative' ),
				'color' => Color_Prop_Type::generate( self::HIGHLIGHT_COLOR ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'inline-grid' ),
				'justify-items' => self::string( 'start' ),
				'align-self' => self::string( 'baseline' ),
			] ),
			'word' => self::word_style(),
		];
	}

	private static function word_style(): Style_Definition {
		return self::style( [
			'width' => self::auto(),
			'min-width' => self::px( 0 ),
			'max-width' => self::percent( 100 ),
			'padding' => self::px( 0 ),
			'display' => self::string( 'block' ),
			'grid-column' => Span_Prop_Type::generate( '1' ),
			'grid-row' => Span_Prop_Type::generate( '1' ),
			'opacity' => self::percent( 0 ),
		] )->add_variant(
			Style_Variant::make()
				->set_breakpoint( self::DESKTOP )
				->set_state( Style_States::CURRENT )
				->add_prop( 'opacity', self::percent( 100 ) )
		);
	}

	private static function layout_preset(): Preset {
		$own_line = self::style( [
			'flex' => Flex_Prop_Type::generate( [
				'flexGrow' => Number_Prop_Type::generate( 0 ),
				'flexShrink' => Number_Prop_Type::generate( 0 ),
				'flexBasis' => self::percent( 100 ),
			] ),
		] );

		return Preset::make( 'layout' )
			->label( __( 'Layout', 'elementor' ) )
			->default( 'inline' )
			->options( [
				Preset_Option::make( 'inline' )->label( __( 'In the sentence', 'elementor' ) ),
				Preset_Option::make( 'own_line' )
					->label( __( 'Word on its own line', 'elementor' ) )
					->style( 'before', $own_line )
					->style( 'after', $own_line ),
			] );
	}

	private static function space_preset(): Preset {
		return Preset::make( self::SPACE_PRESET )
			->label( __( 'Word space', 'elementor' ) )
			->default( 'fit' )
			->options( [
				Preset_Option::make( 'fit' )->label( __( 'Fit each word', 'elementor' ) ),
				Preset_Option::make( self::SPACE_LONGEST )
					->label( __( 'Longest word', 'elementor' ) )
					->style( 'words', self::style( [ 'justify-items' => self::string( 'stretch' ) ] ) )
					->style( 'word', self::style( [ 'text-align' => self::string( 'center' ) ] ) ),
			] );
	}

	private static function align_preset(): Preset {
		return Preset::make( 'align' )
			->label( __( 'Alignment', 'elementor' ) )
			->default( 'start' )
			->options( [
				Preset_Option::make( 'start' )->label( __( 'Start', 'elementor' ) ),
				self::align_option( 'center', __( 'Center', 'elementor' ), 'center', 'center' ),
				self::align_option( 'end', __( 'End', 'elementor' ), 'end', 'end' ),
			] );
	}

	private static function align_option( string $id, string $label, string $text_align, string $justify ): Preset_Option {
		return Preset_Option::make( $id )
			->label( $label )
			->style( 'root', self::style( [
				'text-align' => self::string( $text_align ),
				'justify-content' => self::string( $justify ),
			] ) );
	}

	private static function size_preset(): Preset {
		return Preset::make( 'size' )
			->label( __( 'Size', 'elementor' ) )
			->default( 'display' )
			->options( [
				self::size_option( 'medium', __( 'Medium', 'elementor' ), 36, 28, -0.02, '1.15' ),
				self::size_option( 'large', __( 'Large', 'elementor' ), 48, 34, -0.025, '1.12' ),
				Preset_Option::make( 'display' )->label( __( 'Display', 'elementor' ) ),
				self::size_option( 'huge', __( 'Huge', 'elementor' ), 96, 48, -0.04, '1.02' ),
			] );
	}

	private static function size_option( string $id, string $label, int $size_px, int $mobile_size_px, float $letter_spacing_em, string $line_height ): Preset_Option {
		return Preset_Option::make( $id )
			->label( $label )
			->style( 'root', self::style(
				[
					'font-size' => self::px( $size_px ),
					'letter-spacing' => self::em( $letter_spacing_em ),
					'line-height' => self::custom_size( $line_height ),
				],
				[ 'font-size' => self::px( $mobile_size_px ) ]
			) );
	}

	private static function highlight_preset(): Preset {
		return Preset::make( 'highlight' )
			->label( __( 'Highlight', 'elementor' ) )
			->default( 'color' )
			->options( [
				Preset_Option::make( 'color' )->label( __( 'Color', 'elementor' ) ),
				Preset_Option::make( 'underline' )
					->label( __( 'Underline', 'elementor' ) )
					->style( 'words', self::style( [
						'border-style' => self::string( 'solid' ),
						'border-width' => Border_Width_Prop_Type::generate( [
							'block-start' => self::px( 0 ),
							'inline-end' => self::px( 0 ),
							'block-end' => self::em( 0.07 ),
							'inline-start' => self::px( 0 ),
						] ),
					] ) ),
				Preset_Option::make( 'marker' )
					->label( __( 'Marker', 'elementor' ) )
					->style( 'words', self::style( [ 'background' => self::marker_background() ] ) )
					->style( 'word', self::style( [ 'padding' => self::padding( 0, 0.08 ) ] ) ),
				Preset_Option::make( 'pill' )
					->label( __( 'Pill', 'elementor' ) )
					->style( 'words', self::style( [
						'border-radius' => self::px( 999 ),
						'background' => Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( self::PILL_COLOR ) ] ),
					] ) )
					->style( 'word', self::style( [ 'padding' => self::padding( 0, 0.32 ) ] ) ),
				Preset_Option::make( 'plain' )
					->label( __( 'Plain', 'elementor' ) )
					->style( 'words', self::style( [ 'color' => Color_Prop_Type::generate( self::INHERIT ) ] ) ),
			] );
	}

	/**
	 * A band of the text color behind the lower part of the letters.
	 */
	private static function marker_background(): array {
		$stop = fn ( string $color, int $offset ) => Color_Stop_Prop_Type::generate( [
			'color' => Color_Prop_Type::generate( $color ),
			'offset' => Number_Prop_Type::generate( $offset ),
		] );

		return Background_Prop_Type::generate( [
			'background-overlay' => Background_Overlay_Prop_Type::generate( [
				Background_Gradient_Overlay_Prop_Type::generate( [
					'type' => self::string( 'linear' ),
					'stops' => Gradient_Color_Stop_Prop_Type::generate( [
						$stop( self::TRANSPARENT, 58 ),
						$stop( self::MARKER_COLOR, 58 ),
						$stop( self::MARKER_COLOR, 92 ),
						$stop( self::TRANSPARENT, 92 ),
					] ),
				] ),
			] ),
		] );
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

	/**
	 * Untyped, so a zero stays an int: Size props reject `0.0`.
	 *
	 * @param int|float $block_em
	 * @param int|float $inline_em
	 */
	private static function padding( $block_em, $inline_em ): array {
		return Dimensions_Prop_Type::generate( [
			'block-start' => self::em( $block_em ),
			'inline-end' => self::em( $inline_em ),
			'block-end' => self::em( $block_em ),
			'inline-start' => self::em( $inline_em ),
		] );
	}

	private static function string( string $value ): array {
		return String_Prop_Type::generate( $value );
	}

	private static function px( int $size ): array {
		return self::size( $size, 'px' );
	}

	/**
	 * @param int|float $size
	 */
	private static function em( $size ): array {
		return self::size( $size, 'em' );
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
