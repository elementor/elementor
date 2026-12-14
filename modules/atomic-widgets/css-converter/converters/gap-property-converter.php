<?php

namespace Elementor\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Property_Converter_Base;
use Elementor\Modules\AtomicWidgets\CssConverter\ValueParsers\Css_Token_Splitter;
use Elementor\Modules\AtomicWidgets\CssConverter\ValueParsers\Size_Value_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Layout_Direction_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Gap_Property_Converter extends Property_Converter_Base {
	protected function get_supported_properties(): array {
		return [ 'gap' ];
	}

	protected function do_convert( Conversion_Context $context, array $rule ): bool {
		$tokens = Css_Token_Splitter::split_by_whitespace( trim( $rule['value'] ) );
		$count = count( $tokens );

		if ( 1 === $count ) {
			return $this->convert_single( $context, $tokens[0] );
		}

		if ( 2 === $count ) {
			return $this->convert_pair( $context, $tokens[0], $tokens[1] );
		}

		return false;
	}

	private function convert_single( Conversion_Context $context, string $token ): bool {
		$parsed = Size_Value_Parser::parse( $token );

		if ( null === $parsed ) {
			return false;
		}

		$context->set_prop( 'gap', Size_Prop_Type::generate( $parsed ) );

		return true;
	}

	private function convert_pair( Conversion_Context $context, string $row_token, string $column_token ): bool {
		$row = Size_Value_Parser::parse( $row_token );
		$column = Size_Value_Parser::parse( $column_token );

		if ( null === $row || null === $column ) {
			return false;
		}

		$context->set_prop( 'gap', Layout_Direction_Prop_Type::generate( [
			'row' => Size_Prop_Type::generate( $row ),
			'column' => Size_Prop_Type::generate( $column ),
		] ) );

		return true;
	}
}
