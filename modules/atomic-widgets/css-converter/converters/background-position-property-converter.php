<?php

namespace Elementor\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\ValueParsers\Position_Value_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Image_Position_Offset_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Position_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Background_Position_Property_Converter extends Background_Layer_Field_Converter {
	public function __construct() {
		parent::__construct(
			'background-position',
			'position',
			Position_Prop_Type::get_position_enum_values(),
			Background_Image_Position_Offset_Prop_Type::class,
			[ 'x', 'y' ]
		);
	}

	protected function parse_token( string $token ): ?array {
		$parsed = Position_Value_Parser::parse( $token );

		if ( null === $parsed ) {
			return null;
		}

		if ( isset( $parsed['enum'] ) ) {
			return String_Prop_Type::generate( $parsed['enum'] );
		}

		return Background_Image_Position_Offset_Prop_Type::generate( [
			'x' => Size_Prop_Type::generate( $parsed['x'] ),
			'y' => Size_Prop_Type::generate( $parsed['y'] ),
		] );
	}
}
