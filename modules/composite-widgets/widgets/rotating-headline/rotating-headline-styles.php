<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline;

use Elementor\Modules\AtomicWidgets\PropTypes\Background_Gradient_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Overlay_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Border_Width_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Stop_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Filters\Css_Filter_Func_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Filters\Filter_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Filters\Functions\Blur_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Flex_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Gradient_Color_Stop_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Key_Value_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Layout_Direction_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Selection_Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Span_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Move_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Transform\Functions\Transform_Rotate_Prop_Type;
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
 * The headline's default styles, presets and quick edits, as props only.
 *
 * The words share one grid cell. A word waits see-through and out of the layout; the server prints `e--current` on the
 * word "Start with word" sets, and the handler moves it to the word that shows and `e--leaving` to the one that goes, and marks the box `e--playing` while a change runs. Each
 * animation is a preset whose transitions sit on those two states only, so a word that finished leaving jumps back
 * unseen. Their length is the `--e-rotating-headline-speed` variable, which the handler sets from "Change speed".
 */
class Rotating_Headline_Styles {
	const DESKTOP = 'desktop';
	const MOBILE = 'mobile';

	const ANIMATION_PRESET = 'animation';
	const ANIMATION_SLIDE_UP = 'slide_up';
	const ANIMATION_SLIDE_DOWN = 'slide_down';
	const ANIMATION_FADE = 'fade';
	const ANIMATION_BLUR = 'blur';
	const ANIMATION_FLIP = 'flip';
	const ANIMATION_TYPE = 'type';

	const SPEED_VARIABLE = '--e-rotating-headline-speed';
	const DEFAULT_SPEED = '0.5s';

	const TEXT_COLOR = '#151412';
	const HIGHLIGHT_COLOR = '#6D28D9';
	const INHERIT = 'inherit';
	const TRANSPARENT = 'transparent';
	const MARKER_COLOR = 'color-mix(in srgb, currentColor 22%, transparent)';
	const PILL_COLOR = 'color-mix(in srgb, currentColor 13%, transparent)';

	// Clips a word sliding out of the line or into it, a little above the box for accents; sideways the word is free.
	const SLIDE_CLIP = 'inset(-0.05em -100vw 0 -100vw)';
	const SLIDE_SHARE = 100;
	const BLUR_SHARE = 25;
	const BLUR_EM = 0.12;
	const FLIP_DEG = 90;
	const FLIP_PERSPECTIVE_EM = 4;

	public static function add_to( Widget_Definition $definition ): void {
		foreach ( self::get_defaults() as $part => $style ) {
			$definition->default_style( $part, $style );
		}

		$definition
			->style_section(
				Style_Section::make( __( 'Layout', 'elementor' ) )
					->preset( self::layout_preset() )
					->preset( self::align_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Look', 'elementor' ) )
					->preset( self::size_preset() )
					->preset( self::highlight_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Motion', 'elementor' ) )
					->preset( self::animation_preset() )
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

	/**
	 * A waiting word is see-through and out of the layout, so with "Fit each word" the box is as wide as the words
	 * that show. The one that shows and the one that leaves stay in the shared cell, so neither wraps mid-change.
	 * Only the word that shows takes the pointer: a later word paints above it and would take its clicks.
	 */
	private static function word_style(): Style_Definition {
		$in_layout = [ 'position' => self::string( 'relative' ) ];

		return self::style( [
			'width' => self::auto(),
			'min-width' => self::px( 0 ),
			'max-width' => self::percent( 100 ),
			'padding' => self::px( 0 ),
			'display' => self::string( 'block' ),
			'position' => self::string( 'absolute' ),
			'grid-column' => Span_Prop_Type::generate( '1' ),
			'grid-row' => Span_Prop_Type::generate( '1' ),
			'opacity' => self::percent( 0 ),
			'pointer-events' => self::string( 'none' ),
		] )
			->add_variant( self::state( Style_States::CURRENT, [
				'opacity' => self::percent( 100 ),
				'pointer-events' => self::string( 'auto' ),
			] + $in_layout ) )
			->add_variant( self::state( Style_States::LEAVING, $in_layout ) );
	}

	/**
	 * Where the word sits, and how wide its box is. "Longest word" keeps every word in the layout, so the box is as wide
	 * as the longest one and never moves; otherwise it fits each word.
	 */
	private static function layout_preset(): Preset {
		$own_line = self::style( [
			'flex' => Flex_Prop_Type::generate( [
				'flexGrow' => Number_Prop_Type::generate( 0 ),
				'flexShrink' => Number_Prop_Type::generate( 0 ),
				'flexBasis' => self::percent( 100 ),
			] ),
		] );
		$longest_words = self::style( [ 'justify-items' => self::string( 'stretch' ) ] );
		$longest_word = self::style( [
			'text-align' => self::string( 'center' ),
			'position' => self::string( 'relative' ),
		] );

		return Preset::make( 'layout' )
			->label( __( 'Layout', 'elementor' ) )
			->default( 'inline' )
			->options( [
				Preset_Option::make( 'inline' )->label( __( 'In the sentence', 'elementor' ) ),
				Preset_Option::make( 'inline_longest' )
					->label( __( 'In the sentence, longest word', 'elementor' ) )
					->style( 'words', $longest_words )
					->style( 'word', $longest_word ),
				Preset_Option::make( 'own_line' )
					->label( __( 'Word on its own line', 'elementor' ) )
					->style( 'before', $own_line )
					->style( 'after', $own_line ),
				Preset_Option::make( 'own_line_longest' )
					->label( __( 'Own line, longest word', 'elementor' ) )
					->style( 'before', $own_line )
					->style( 'after', $own_line )
					->style( 'words', $longest_words )
					->style( 'word', $longest_word ),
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
	 * How a word comes in and goes out. A waiting word sits where the next one comes from; the transitions are on the
	 * showing and leaving states only.
	 */
	private static function animation_preset(): Preset {
		return Preset::make( self::ANIMATION_PRESET )
			->label( __( 'Animation', 'elementor' ) )
			->default( self::ANIMATION_SLIDE_UP )
			->options( [
				self::slide_option( self::ANIMATION_SLIDE_UP, __( 'Slide up', 'elementor' ), 1 ),
				self::slide_option( self::ANIMATION_SLIDE_DOWN, __( 'Slide down', 'elementor' ), -1 ),
				self::motion_option( self::ANIMATION_FADE, __( 'Fade', 'elementor' ), [], [], [] ),
				self::motion_option(
					self::ANIMATION_BLUR,
					__( 'Blur', 'elementor' ),
					[
						'filter' => self::blur( self::BLUR_EM ),
						'transform' => self::move( self::BLUR_SHARE ),
					],
					[
						'filter' => self::blur( 0 ),
						'transform' => self::move( 0 ),
					],
					[
						'filter' => self::blur( self::BLUR_EM ),
						'transform' => self::move( -self::BLUR_SHARE ),
					]
				),
				self::motion_option(
					self::ANIMATION_FLIP,
					__( 'Flip', 'elementor' ),
					[ 'transform' => self::flip( self::FLIP_DEG ) ],
					[ 'transform' => self::flip( 0 ) ],
					[ 'transform' => self::flip( -self::FLIP_DEG ) ]
				)->style( 'words', self::style( [
					'transform' => Transform_Prop_Type::generate( [ 'perspective' => self::em( self::FLIP_PERSPECTIVE_EM ) ] ),
				] ) ),
				// The handler types and erases the words itself. Restating the waiting look gives the words this option's
				// class, which is how the handler knows.
				Preset_Option::make( self::ANIMATION_TYPE )
					->label( __( 'Type', 'elementor' ) )
					->style( 'word', self::style( [ 'opacity' => self::percent( 0 ) ] ) ),
			] );
	}

	/**
	 * @param string $id
	 * @param string $label
	 * @param int    $direction 1 to move up, -1 to move down.
	 */
	private static function slide_option( string $id, string $label, int $direction ): Preset_Option {
		return self::motion_option(
			$id,
			$label,
			[ 'transform' => self::move( $direction * self::SLIDE_SHARE ) ],
			[ 'transform' => self::move( 0 ) ],
			[ 'transform' => self::move( -$direction * self::SLIDE_SHARE ) ]
		)->style( 'words', Style_Definition::make()->add_variant(
			self::state( Style_States::PLAYING, [ 'clip-path' => self::string( self::SLIDE_CLIP ) ] )
		) );
	}

	private static function motion_option( string $id, string $label, array $waiting, array $current, array $leaving ): Preset_Option {
		$transition = [ 'transition' => self::transition() ];
		$word = self::style( [ 'opacity' => self::percent( 0 ) ] + $waiting );

		$word->add_variant( self::state( Style_States::CURRENT, [ 'opacity' => self::percent( 100 ) ] + $current + $transition ) );
		$word->add_variant( self::state( Style_States::LEAVING, [ 'opacity' => self::percent( 0 ) ] + $leaving + $transition ) );

		return Preset_Option::make( $id )->label( $label )->style( 'word', $word );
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

	/**
	 * All properties, for as long as the "Change speed" setting says.
	 */
	private static function transition(): array {
		return Transition_Prop_Type::generate( [
			Selection_Size_Prop_Type::generate( [
				'selection' => Key_Value_Prop_Type::generate( [
					'key' => self::string( 'All properties' ),
					'value' => self::string( 'all' ),
				] ),
				'size' => self::custom_size( 'var(' . self::SPEED_VARIABLE . ', ' . self::DEFAULT_SPEED . ')' ),
			] ),
		] );
	}

	/**
	 * Moves the word up or down by a share of its own height.
	 *
	 * @param int $share_percent
	 */
	private static function move( int $share_percent ): array {
		return self::transform( Transform_Move_Prop_Type::generate( [
			'x' => self::px( 0 ),
			'y' => self::percent( $share_percent ),
			'z' => self::px( 0 ),
		] ) );
	}

	private static function flip( int $degrees ): array {
		return self::transform( Transform_Rotate_Prop_Type::generate( [
			'x' => self::size( $degrees, 'deg' ),
			'y' => self::size( 0, 'deg' ),
			'z' => self::size( 0, 'deg' ),
		] ) );
	}

	private static function transform( array $transform_function ): array {
		return Transform_Prop_Type::generate( [
			'transform-functions' => Transform_Functions_Prop_Type::generate( [ $transform_function ] ),
		] );
	}

	/**
	 * @param int|float $size_em
	 */
	private static function blur( $size_em ): array {
		return Filter_Prop_Type::generate( [
			Css_Filter_Func_Prop_Type::generate( [
				'func' => self::string( 'blur' ),
				'args' => Blur_Prop_Type::generate( [ 'size' => self::em( $size_em ) ] ),
			] ),
		] );
	}

	private static function quick_edit( string $style_prop, string $label, array $targets ): Quick_Edit {
		return Quick_Edit::make( $style_prop )->label( $label )->targets( $targets );
	}

	private static function state( string $state, array $props ): Style_Variant {
		return Style_Variant::make()->set_breakpoint( self::DESKTOP )->set_state( $state )->add_props( $props );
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
