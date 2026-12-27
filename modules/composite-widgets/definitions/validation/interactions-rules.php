<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Each section groups inner parts in the widget's Interactions tab, after the root's own interactions.
 * Slot content is never indexed as a part, so neither the root nor slot content can be a target.
 */
class Interactions_Rules {
	const INTERACTIONS_KEY = 'interactions';
	const SECTIONS_KEY = 'sections';
	const SECTION_TITLE_KEY = 'section';
	const FIELDS_KEY = 'fields';
	const LABEL_KEY = 'label';
	const TARGET_KEY = 'target';
	const PART_KEY = 'part';

	const INTERACTIONS_KEYS = [ self::SECTIONS_KEY ];
	const SECTION_KEYS = [ self::SECTION_TITLE_KEY, self::FIELDS_KEY ];
	const FIELD_KEYS = [ self::LABEL_KEY, self::TARGET_KEY ];
	const TARGET_KEYS = [ self::PART_KEY ];

	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		if ( ! isset( $definition[ self::INTERACTIONS_KEY ] ) ) {
			return;
		}

		$interactions = $definition[ self::INTERACTIONS_KEY ];

		Unknown_Keys::validate( $interactions, self::INTERACTIONS_KEYS, self::INTERACTIONS_KEY, $errors );

		if ( ! isset( $interactions[ self::SECTIONS_KEY ] ) ) {
			return;
		}

		if ( ! is_array( $interactions[ self::SECTIONS_KEY ] ) ) {
			$errors->add( self::INTERACTIONS_KEY . '.' . self::SECTIONS_KEY, Definition_Error_Codes::INTERACTIONS_INVALID );
			return;
		}

		$root_part = $definition['template'][ Widget_Markers::PART_KEY ] ?? null;
		$seen_titles = [];
		$seen_parts = [];

		foreach ( $interactions[ self::SECTIONS_KEY ] as $section_index => $section ) {
			$section_path = self::INTERACTIONS_KEY . '.' . self::SECTIONS_KEY . ".{$section_index}";

			if ( ! is_array( $section ) ) {
				$errors->add( $section_path, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			Unknown_Keys::validate( $section, self::SECTION_KEYS, $section_path, $errors );

			if ( ! $this->is_valid_section( $section ) ) {
				$errors->add( $section_path, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			$title = $section[ self::SECTION_TITLE_KEY ];

			if ( isset( $seen_titles[ $title ] ) ) {
				$errors->add( $section_path, Definition_Error_Codes::INTERACTIONS_INVALID );
			}

			$seen_titles[ $title ] = true;

			$this->validate_fields( $section[ self::FIELDS_KEY ], "{$section_path}." . self::FIELDS_KEY, $parts, $root_part, $seen_parts, $errors );
		}
	}

	private function validate_fields( array $fields, string $fields_path, array $parts, ?string $root_part, array &$seen_parts, Parse_Errors $errors ): void {
		foreach ( $fields as $field_index => $field ) {
			$field_path = "{$fields_path}.{$field_index}";

			if ( ! is_array( $field ) ) {
				$errors->add( $field_path, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			Unknown_Keys::validate( $field, self::FIELD_KEYS, $field_path, $errors );

			$label = $field[ self::LABEL_KEY ] ?? null;
			$target = $field[ self::TARGET_KEY ] ?? null;

			if ( ! is_string( $label ) || '' === $label || ! is_array( $target ) ) {
				$errors->add( $field_path, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			$target_path = "{$field_path}." . self::TARGET_KEY;
			Unknown_Keys::validate( $target, self::TARGET_KEYS, $target_path, $errors );

			$part = $target[ self::PART_KEY ] ?? null;

			if ( ! is_string( $part ) || '' === $part ) {
				$errors->add( "{$target_path}." . self::PART_KEY, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			$error_code = $this->get_part_error_code( $part, $parts, $root_part, $seen_parts );

			if ( null !== $error_code ) {
				$errors->add( "{$target_path}." . self::PART_KEY, $error_code );
			}

			$seen_parts[ $part ] = true;
		}
	}

	private function is_valid_section( array $section ): bool {
		$title = $section[ self::SECTION_TITLE_KEY ] ?? null;
		$fields = $section[ self::FIELDS_KEY ] ?? null;

		return is_string( $title ) && '' !== $title && is_array( $fields ) && ! empty( $fields );
	}

	private function get_part_error_code( string $part, array $parts, ?string $root_part, array $seen_parts ): ?string {
		if ( ! isset( $parts[ $part ] ) ) {
			return Definition_Error_Codes::TARGET_PART_NOT_FOUND;
		}

		if ( $root_part === $part ) {
			return Definition_Error_Codes::TARGET_PART_IS_ROOT;
		}

		if ( isset( $seen_parts[ $part ] ) ) {
			return Definition_Error_Codes::INTERACTIONS_INVALID;
		}

		return null;
	}
}
