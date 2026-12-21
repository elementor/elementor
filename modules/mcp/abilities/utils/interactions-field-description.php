<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interactions_Field_Description {
	const FILTER = 'elementor/mcp/interactions/field_description';

	public static function filter( string $description, string $ability_id ): string {
		$filtered = apply_filters( self::FILTER, $description, $ability_id );

		return is_string( $filtered ) ? $filtered : $description;
	}
}
