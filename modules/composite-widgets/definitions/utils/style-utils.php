<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Utils;

use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Quick_Edit;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Builds a native widget's default and preset styles from plain values.
 */
trait Style_Utils {
	private static function style( array $props, array $mobile_props = [] ): Style_Definition {
		return self::responsive( $props, [], $mobile_props );
	}

	private static function responsive( array $desktop_props, array $tablet_props = [], array $mobile_props = [] ): Style_Definition {
		$style = Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP )->add_props( $desktop_props )
		);

		foreach ( [
			Breakpoints_Manager::BREAKPOINT_KEY_TABLET => $tablet_props,
			Breakpoints_Manager::BREAKPOINT_KEY_MOBILE => $mobile_props,
		] as $breakpoint => $props ) {
			if ( ! empty( $props ) ) {
				$style->add_variant( Style_Variant::make()->set_breakpoint( $breakpoint )->add_props( $props ) );
			}
		}

		return $style;
	}

	private static function state( string $state, array $props ): Style_Variant {
		return Style_Variant::make()
			->set_breakpoint( Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP )
			->set_state( $state )
			->add_props( $props );
	}

	private static function quick_edit( string $style_prop, string $label, array $targets ): Quick_Edit {
		return Quick_Edit::make( $style_prop )->label( $label )->targets( $targets );
	}

	private static function string( string $value ): array {
		return String_Prop_Type::generate( $value );
	}

	private static function background( string $color ): array {
		return Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( $color ) ] );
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

	/**
	 * @param int|float $size
	 */
	private static function px( $size ): array {
		return self::size( $size, 'px' );
	}

	/**
	 * @param int|float $size
	 */
	private static function em( $size ): array {
		return self::size( $size, 'em' );
	}

	/**
	 * @param int|float $size
	 */
	private static function percent( $size ): array {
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
