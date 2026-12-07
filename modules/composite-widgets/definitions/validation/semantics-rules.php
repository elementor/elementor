<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Semantics\Semantics;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Checks the optional `semantics` block: a schema.org type name, and properties that each point at a prop of a part.
 * A property on a repeated part names its repeater, and then yields one value per item.
 */
class Semantics_Rules {
	const PATH = Semantics::KEY;
	const BLOCK_KEYS = [ Semantics::TYPE_KEY, Semantics::PROPERTIES_KEY ];
	const PROPERTY_KEYS = [ Semantics::PART_KEY, Semantics::PROP_KEY, Semantics::REPEATER_KEY, Semantics::PARSE_KEY ];

	/**
	 * @param array                                             $definition
	 * @param array<string, array{path: string, schema: array}> $parts
	 * @param Parse_Errors                                      $errors
	 */
	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		if ( ! array_key_exists( Semantics::KEY, $definition ) ) {
			return;
		}

		$semantics = $definition[ Semantics::KEY ];

		if ( ! is_array( $semantics ) ) {
			$errors->add( self::PATH, Definition_Error_Codes::SEMANTICS_INVALID );
			return;
		}

		Unknown_Keys::validate( $semantics, self::BLOCK_KEYS, self::PATH, $errors );

		$type = $semantics[ Semantics::TYPE_KEY ] ?? null;

		if ( ! is_string( $type ) || ! preg_match( Semantics::TYPE_PATTERN, $type ) ) {
			$errors->add( self::PATH . '.' . Semantics::TYPE_KEY, Definition_Error_Codes::SEMANTICS_INVALID );
		}

		$properties = $semantics[ Semantics::PROPERTIES_KEY ] ?? null;

		if ( ! is_array( $properties ) || empty( $properties ) || array_keys( $properties ) === range( 0, count( $properties ) - 1 ) ) {
			$errors->add( self::PATH . '.' . Semantics::PROPERTIES_KEY, Definition_Error_Codes::SEMANTICS_INVALID );
			return;
		}

		$repeated_parts = array_flip( Repeaters::get_repeated_part_names( $definition ) );

		foreach ( $properties as $property => $mapping ) {
			$this->validate_property(
				$definition,
				$parts,
				$repeated_parts,
				(string) $property,
				$mapping,
				self::PATH . '.' . Semantics::PROPERTIES_KEY . ".{$property}",
				$errors
			);
		}
	}

	private function validate_property( array $definition, array $parts, array $repeated_parts, string $property, $mapping, string $path, Parse_Errors $errors ): void {
		if ( ! preg_match( Semantics::PROPERTY_PATTERN, $property ) || ! is_array( $mapping ) ) {
			$errors->add( $path, Definition_Error_Codes::SEMANTICS_INVALID );
			return;
		}

		Unknown_Keys::validate( $mapping, self::PROPERTY_KEYS, $path, $errors );

		$parse = $mapping[ Semantics::PARSE_KEY ] ?? null;

		if ( null !== $parse && ! in_array( $parse, Semantics::PARSERS, true ) ) {
			$errors->add( "{$path}." . Semantics::PARSE_KEY, Definition_Error_Codes::SEMANTICS_INVALID );
		}

		$part = $mapping[ Semantics::PART_KEY ] ?? null;
		$prop = $mapping[ Semantics::PROP_KEY ] ?? null;

		if ( ! is_string( $part ) || ! isset( $parts[ $part ] ) ) {
			$errors->add( "{$path}." . Semantics::PART_KEY, Definition_Error_Codes::TARGET_PART_NOT_FOUND );
			return;
		}

		if ( ! is_string( $prop ) || ! array_key_exists( $prop, $parts[ $part ]['schema'] ?? [] ) ) {
			$errors->add( "{$path}." . Semantics::PROP_KEY, Definition_Error_Codes::TARGET_PROP_NOT_FOUND );
			return;
		}

		$repeater_id = $mapping[ Semantics::REPEATER_KEY ] ?? null;

		if ( null === $repeater_id ) {
			if ( isset( $repeated_parts[ $part ] ) ) {
				$errors->add( "{$path}." . Semantics::PART_KEY, Definition_Error_Codes::SEMANTICS_REPEATED_PART );
			}

			return;
		}

		$entry = is_string( $repeater_id ) ? Repeaters::find_entry( $definition, $repeater_id ) : null;

		if ( null === $entry ) {
			$errors->add( "{$path}." . Semantics::REPEATER_KEY, Definition_Error_Codes::SEMANTICS_INVALID );
			return;
		}

		if ( ! in_array( $part, Repeaters::get_item_part_names( $definition, $entry ), true ) ) {
			$errors->add( "{$path}." . Semantics::PART_KEY, Definition_Error_Codes::REPEATER_FIELD_OUTSIDE_ITEM );
		}
	}
}
