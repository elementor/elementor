<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Animated_Stat;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Writes the stat's number the way its handler does (`animated-stat-number.js`), so the page prints the number the
 * count ends on. Both are tested against `tests/fixtures/animated-stat-numbers.json`.
 */
class Animated_Stat_Number {
	const NO_BREAK_SPACE = "\u{00A0}";
	const LEFT_TO_RIGHT_MARK = "\u{200E}";

	const SEPARATORS = [
		'comma' => ',',
		'period' => '.',
		'space' => self::NO_BREAK_SPACE,
		'apostrophe' => "'",
		'none' => '',
	];

	const DEFAULT_SEPARATOR = 'comma';

	// More decimal places than a stat needs; it also keeps a float's rounding noise out.
	const MAX_PLACES = 6;

	const RIGHT_TO_LEFT_LETTERS = '/[\p{Hebrew}\p{Arabic}]/u';

	public static function separator_for( $setting ): string {
		return self::SEPARATORS[ is_string( $setting ) ? $setting : '' ] ?? self::SEPARATORS[ self::DEFAULT_SEPARATOR ];
	}

	/**
	 * A setting's number, or the fallback when it isn't one.
	 *
	 * @param mixed     $value
	 * @param int|float $fallback
	 * @return int|float
	 */
	public static function to_number( $value, $fallback = 0 ) {
		return is_numeric( $value ) && is_finite( (float) $value ) ? $value + 0 : $fallback;
	}

	/**
	 * The decimal places the number was typed with: `4.95` has 2, `12500` has none.
	 *
	 * @param int|float $value
	 */
	public static function places( $value ): int {
		$fixed = preg_replace( '/\.?0+$/', '', sprintf( '%.' . self::MAX_PLACES . 'F', abs( $value ) ) );
		$dot = strpos( $fixed, '.' );

		return false === $dot ? 0 : strlen( $fixed ) - $dot - 1;
	}

	/**
	 * The count shows the decimal places of whichever of its numbers has more, so it doesn't change width on the way.
	 *
	 * @param int|float $start
	 * @param int|float $end
	 */
	public static function places_for( $start, $end ): int {
		return max( self::places( $start ), self::places( $end ) );
	}

	/**
	 * The decimal mark is the one the separator leaves free.
	 */
	public static function decimal_mark_for( string $separator ): string {
		return '.' === $separator ? ',' : '.';
	}

	/**
	 * The value with the decimal places and the separator. On a right-to-left row a minus sign gets a left-to-right
	 * mark, so it stays in front of the digits.
	 *
	 * @param int|float $value
	 */
	public static function format( $value, int $places, string $separator, bool $is_rtl = false ): string {
		$fixed = number_format( abs( $value ), $places, '.', '' );
		$pieces = explode( '.', $fixed );
		$is_negative = $value < 0 && 0.0 !== (float) $fixed;
		$sign = $is_negative ? ( $is_rtl ? self::LEFT_TO_RIGHT_MARK : '' ) . '-' : '';
		$grouped = preg_replace( '/\B(?=(\d{3})+$)/', $separator, $pieces[0] );

		return $sign . $grouped . ( isset( $pieces[1] ) ? self::decimal_mark_for( $separator ) . $pieces[1] : '' );
	}

	public static function is_right_to_left( string $text ): bool {
		return 1 === preg_match( self::RIGHT_TO_LEFT_LETTERS, $text );
	}
}
