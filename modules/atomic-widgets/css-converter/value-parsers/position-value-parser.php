<?php

namespace Elementor\Modules\AtomicWidgets\CssConverter\ValueParsers;

use Elementor\Modules\AtomicWidgets\PropTypes\Position_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Position_Value_Parser {
	const SINGLE_KEYWORD_TO_ENUM = [
		'center' => 'center center',
		'top'    => 'top center',
		'bottom' => 'bottom center',
		'left'   => 'center left',
		'right'  => 'center right',
	];

	const HORIZONTAL_KEYWORD_PERCENT = [
		'left'   => 0,
		'center' => 50,
		'right'  => 100,
	];

	const VERTICAL_KEYWORD_PERCENT = [
		'top'    => 0,
		'center' => 50,
		'bottom' => 100,
	];

	const DEFAULT_VERTICAL_PERCENT = 50;
	const UNBOUNDED_SINGLE_VALUE_PATTERN = '/^(?:var|env)\(/i';

	public static function parse( string $value ): ?array {
		$tokens = Css_Token_Splitter::split_by_whitespace( trim( $value ) );
		$count = count( $tokens );

		if ( 1 === $count ) {
			return self::parse_single( $tokens[0] );
		}

		if ( 2 === $count ) {
			return self::parse_pair( $tokens[0], $tokens[1] );
		}

		return null;
	}

	private static function parse_single( string $token ): ?array {
		$lower = strtolower( $token );

		if ( isset( self::SINGLE_KEYWORD_TO_ENUM[ $lower ] ) ) {
			return [ 'enum' => self::SINGLE_KEYWORD_TO_ENUM[ $lower ] ];
		}

		if ( 1 === preg_match( self::UNBOUNDED_SINGLE_VALUE_PATTERN, $token ) ) {
			return null;
		}

		$x = self::parse_size( $token );

		if ( null === $x ) {
			return null;
		}

		return [
			'x' => $x,
			'y' => [
				'size' => self::DEFAULT_VERTICAL_PERCENT,
				'unit' => Size_Constants::UNIT_PERCENT,
			],
		];
	}

	private static function parse_pair( string $first, string $second ): ?array {
		$enum = self::normalize_keyword_pair( $first, $second );

		if ( null !== $enum ) {
			return [ 'enum' => $enum ];
		}

		$x = self::parse_axis_value( $first, self::HORIZONTAL_KEYWORD_PERCENT );
		$y = self::parse_axis_value( $second, self::VERTICAL_KEYWORD_PERCENT );

		if ( null === $x || null === $y ) {
			return null;
		}

		return [
			'x' => $x,
			'y' => $y,
		];
	}

	private static function normalize_keyword_pair( string $first, string $second ): ?string {
		$first_lower = strtolower( $first );
		$second_lower = strtolower( $second );
		$enum_values = Position_Prop_Type::get_position_enum_values();

		$candidate = $first_lower . ' ' . $second_lower;

		if ( in_array( $candidate, $enum_values, true ) ) {
			return $candidate;
		}

		$swapped = $second_lower . ' ' . $first_lower;

		if ( in_array( $swapped, $enum_values, true ) ) {
			return $swapped;
		}

		return null;
	}

	private static function parse_axis_value( string $token, array $keyword_map ): ?array {
		$lower = strtolower( $token );

		if ( isset( $keyword_map[ $lower ] ) ) {
			return [
				'size' => $keyword_map[ $lower ],
				'unit' => Size_Constants::UNIT_PERCENT,
			];
		}

		return self::parse_size( $token );
	}

	private static function parse_size( string $token ): ?array {
		$parsed = Size_Value_Parser::parse( $token );

		if ( null === $parsed || ! in_array( $parsed['unit'], Size_Constants::position(), true ) ) {
			return null;
		}

		return $parsed;
	}
}
