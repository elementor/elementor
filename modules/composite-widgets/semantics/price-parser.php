<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Reads an amount and a currency out of display text such as "$29 / month", "29,90 €" or "USD 1,200".
 *
 * Text is what price parts hold today, so this is a bridge: a typed price prop (or a binding to the
 * product it shows) would make it unnecessary. A symbol shared by several currencies ($) maps to the
 * most common one, which is a guess; an ISO code in the text wins.
 */
class Price_Parser {
	const SYMBOLS = [
		'$' => 'USD',
		'€' => 'EUR',
		'£' => 'GBP',
		'₪' => 'ILS',
		'¥' => 'JPY',
		'₹' => 'INR',
	];

	const AMOUNT_PATTERN = '/\d[\d.,\s]*/u';
	const ISO_CODE_PATTERN = '/\b([A-Z]{3})\b/';

	/**
	 * @return array{price: string, priceCurrency?: string}|null Null when the text holds no amount.
	 */
	public static function parse( string $text ): ?array {
		if ( ! preg_match( self::AMOUNT_PATTERN, $text, $amount_match ) ) {
			return null;
		}

		$amount = self::normalize_amount( trim( $amount_match[0] ) );

		if ( null === $amount ) {
			return null;
		}

		$result = [ 'price' => $amount ];
		$currency = self::find_currency( $text );

		if ( null !== $currency ) {
			$result['priceCurrency'] = $currency;
		}

		return $result;
	}

	private static function find_currency( string $text ): ?string {
		if ( preg_match( self::ISO_CODE_PATTERN, $text, $match ) ) {
			return $match[1];
		}

		foreach ( self::SYMBOLS as $symbol => $code ) {
			if ( false !== mb_strpos( $text, $symbol ) ) {
				return $code;
			}
		}

		return null;
	}

	/**
	 * "1,200.50" and "1.200,50" both become "1200.50": the last separator followed by exactly two digits is the
	 * decimal point, any other separator groups thousands.
	 */
	private static function normalize_amount( string $amount ): ?string {
		$amount = preg_replace( '/\s+/u', '', $amount );
		$decimals = '';

		if ( preg_match( '/[.,](\d{1,2})$/', $amount, $match ) ) {
			$decimals = $match[1];
			$amount = substr( $amount, 0, -strlen( $match[0] ) );
		}

		$integer = str_replace( [ '.', ',' ], '', $amount );

		if ( '' === $integer || ! ctype_digit( $integer ) ) {
			return null;
		}

		$integer = ltrim( $integer, '0' );
		$integer = '' === $integer ? '0' : $integer;

		return '' === $decimals ? $integer : $integer . '.' . str_pad( $decimals, 2, '0' );
	}
}
