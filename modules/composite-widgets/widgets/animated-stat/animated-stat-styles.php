<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Animated_Stat;

use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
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
 * The stat's default styles, presets and quick edits, as props only.
 *
 * The root is a one-column grid, two columns side by side. The number row is a wrapping flex row of its prefix, number
 * and suffix on one baseline, so their order follows the row's `dir` (the server sets it) and each one can move or
 * scale on its own. The "Number gap" quick edit spaces them. The alignment places the row through the grid's
 * `justify-items`, and its wrapped lines through `justify-content`.
 */
class Animated_Stat_Styles {
	const DESKTOP = 'desktop';
	const TABLET = 'tablet';
	const MOBILE = 'mobile';

	const CARD_TEXT_COLOR = '#111827';
	const CARD_BACKGROUND = '#f3f4f6';
	const OUTLINE_COLOR = '#d1d5db';

	const ONE_COLUMN = 'minmax(0, 1fr)';
	const SIDE_BY_SIDE_COLUMNS = 'max-content minmax(0, auto)';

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
					->preset( self::look_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Quick access', 'elementor' ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Number size', 'elementor' ), [ 'row' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Number color', 'elementor' ), [ 'row' ] ) )
					->quick_edit( self::quick_edit( 'gap', __( 'Number gap', 'elementor' ), [ 'row' ] ) )
					->quick_edit( self::quick_edit( 'font-size', __( 'Caption size', 'elementor' ), [ 'caption' ] ) )
					->quick_edit( self::quick_edit( 'color', __( 'Caption color', 'elementor' ), [ 'caption' ] ) )
			);
	}

	/**
	 * @return array<string, Style_Definition>
	 */
	private static function get_defaults(): array {
		// The site's own paragraph color would otherwise win over the color the row and the Card look set.
		$row_item = [
			'align-self' => self::string( 'baseline' ),
			'margin' => self::px( 0 ),
			'padding' => self::px( 0 ),
			'color' => self::inherit_color(),
		];
		$text = self::style( $row_item );

		return [
			'root' => self::style( [
				'width' => self::percent( 100 ),
				'min-width' => self::px( 0 ),
				'text-align' => self::string( 'start' ),
				'padding' => self::px( 0 ),
				'display' => self::string( 'grid' ),
				'gap' => self::px( 8 ),
				'grid-template-columns' => self::string( self::ONE_COLUMN ),
				'justify-items' => self::string( 'start' ),
				'align-content' => self::string( 'start' ),
			] ),
			'row' => self::responsive(
				[
					'display' => self::string( 'flex' ),
					'flex-direction' => self::string( 'row' ),
					'flex-wrap' => self::string( 'wrap' ),
					'gap' => self::px( 0 ),
					'width' => self::auto(),
					'min-width' => self::px( 0 ),
					'max-width' => self::percent( 100 ),
					'font-weight' => self::string( '700' ),
					'font-size' => self::px( 48 ),
					'line-height' => self::custom_size( '1.1' ),
					'margin' => self::px( 0 ),
					'padding' => self::px( 0 ),
				],
				[ 'font-size' => self::px( 44 ) ],
				[ 'font-size' => self::px( 40 ) ]
			),
			'prefix' => $text,
			// A container is otherwise as wide as the row, and its minimum width would pad a short number.
			'number' => self::style( $row_item + [
				'width' => self::auto(),
				'min-width' => self::auto(),
			] ),
			'suffix' => $text,
			'caption' => self::style( [
				'color' => self::inherit_color(),
				'font-size' => self::px( 18 ),
				'line-height' => self::custom_size( '1.4' ),
				'margin' => self::px( 0 ),
			] )->add_variant( self::state( Style_States::EMPTY, [ 'display' => self::string( 'none' ) ] ) ),
		];
	}

	/**
	 * Side by side, the number takes the width it needs and the caption the rest; on phones they stack again.
	 */
	private static function layout_preset(): Preset {
		return Preset::make( 'layout' )
			->label( __( 'Layout', 'elementor' ) )
			->default( 'below' )
			->options( [
				Preset_Option::make( 'below' )->label( __( 'Caption below', 'elementor' ) ),
				Preset_Option::make( 'above' )
					->label( __( 'Caption above', 'elementor' ) )
					->style( 'caption', self::style( [ 'order' => Number_Prop_Type::generate( -1 ) ] ) ),
				Preset_Option::make( 'side' )
					->label( __( 'Side by side', 'elementor' ) )
					->style( 'root', self::responsive(
						[
							'gap' => self::px( 16 ),
							'grid-template-columns' => self::string( self::SIDE_BY_SIDE_COLUMNS ),
							'align-items' => self::string( 'center' ),
						],
						[],
						[
							'gap' => self::px( 8 ),
							'grid-template-columns' => self::string( self::ONE_COLUMN ),
						]
					) ),
			] );
	}

	private static function align_preset(): Preset {
		return Preset::make( 'align' )
			->label( __( 'Alignment', 'elementor' ) )
			->default( 'start' )
			->options( [
				Preset_Option::make( 'start' )->label( __( 'Start', 'elementor' ) ),
				self::align_option( 'center', __( 'Center', 'elementor' ), 'center' ),
				self::align_option( 'end', __( 'End', 'elementor' ), 'flex-end' ),
			] );
	}

	private static function align_option( string $align, string $label, string $justify_row ): Preset_Option {
		return Preset_Option::make( $align )
			->label( $label )
			->style( 'root', self::style( [
				'text-align' => self::string( $align ),
				'justify-items' => self::string( $align ),
			] ) )
			->style( 'row', self::style( [ 'justify-content' => self::string( $justify_row ) ] ) );
	}

	private static function look_preset(): Preset {
		$boxed = [
			'padding' => self::px( 24 ),
			'border-radius' => self::px( 16 ),
		];

		return Preset::make( 'look' )
			->label( __( 'Look', 'elementor' ) )
			->default( 'plain' )
			->options( [
				Preset_Option::make( 'plain' )->label( __( 'Plain', 'elementor' ) ),
				Preset_Option::make( 'card' )
					->label( __( 'Card', 'elementor' ) )
					->style( 'root', self::boxed( $boxed + [
						'color' => Color_Prop_Type::generate( self::CARD_TEXT_COLOR ),
						'background' => Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( self::CARD_BACKGROUND ) ] ),
					] ) ),
				Preset_Option::make( 'outline' )
					->label( __( 'Outline', 'elementor' ) )
					->style( 'root', self::boxed( $boxed + [
						'border-width' => self::px( 1 ),
						'border-color' => Color_Prop_Type::generate( self::OUTLINE_COLOR ),
						'border-style' => self::string( 'solid' ),
					] ) ),
			] );
	}

	private static function boxed( array $props ): Style_Definition {
		return self::responsive( $props, [ 'padding' => self::px( 20 ) ], [ 'padding' => self::px( 16 ) ] );
	}

	private static function quick_edit( string $style_prop, string $label, array $targets ): Quick_Edit {
		return Quick_Edit::make( $style_prop )->label( $label )->targets( $targets );
	}

	private static function state( string $state, array $props ): Style_Variant {
		return Style_Variant::make()->set_breakpoint( self::DESKTOP )->set_state( $state )->add_props( $props );
	}

	private static function style( array $props ): Style_Definition {
		return self::responsive( $props );
	}

	private static function responsive( array $desktop_props, array $tablet_props = [], array $mobile_props = [] ): Style_Definition {
		$style = Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( $desktop_props )
		);

		foreach ( [
			self::TABLET => $tablet_props,
			self::MOBILE => $mobile_props,
		] as $breakpoint => $props ) {
			if ( ! empty( $props ) ) {
				$style->add_variant( Style_Variant::make()->set_breakpoint( $breakpoint )->add_props( $props ) );
			}
		}

		return $style;
	}

	private static function inherit_color(): array {
		return Color_Prop_Type::generate( 'inherit' );
	}

	private static function string( string $value ): array {
		return String_Prop_Type::generate( $value );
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
