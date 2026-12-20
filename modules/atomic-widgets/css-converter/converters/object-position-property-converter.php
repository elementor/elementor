<?php

namespace Elementor\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\CssConverter\Property_Converter_Base;
use Elementor\Modules\AtomicWidgets\CssConverter\ValueParsers\Position_Value_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Position_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Object_Position_Property_Converter extends Property_Converter_Base {
	protected function get_supported_properties(): array {
		return [ 'object-position' ];
	}

	protected function do_convert( Conversion_Context $context, array $rule ): bool {
		$parsed = Position_Value_Parser::parse( $rule['value'] );

		if ( null === $parsed ) {
			return false;
		}

		if ( isset( $parsed['enum'] ) ) {
			$context->set_prop( 'object-position', String_Prop_Type::generate( $parsed['enum'] ) );

			return true;
		}

		$context->set_prop( 'object-position', Position_Prop_Type::generate( [
			'x' => Size_Prop_Type::generate( $parsed['x'] ),
			'y' => Size_Prop_Type::generate( $parsed['y'] ),
		] ) );

		return true;
	}
}
