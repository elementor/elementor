<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget Style tab, as `style.sections: [ { section, fields } ]`, like `general`. A field is a preset when it
 * has `options` and a quick edit when it has `style_prop`. Read presets and quick edits through this class only,
 * so no reader depends on where they sit.
 */
class Style_Sections {
	const STYLE_KEY = 'style';
	const SECTIONS_KEY = 'sections';
	const SECTION_TITLE_KEY = 'section';
	const FIELDS_KEY = 'fields';
	const PRESET_OPTIONS_KEY = 'options';
	const QUICK_EDIT_PROP_KEY = 'style_prop';

	public static function get_sections( array $definition ): array {
		$sections = $definition[ self::STYLE_KEY ][ self::SECTIONS_KEY ] ?? [];

		return is_array( $sections ) ? $sections : [];
	}

	public static function is_preset( $field ): bool {
		return is_array( $field ) && isset( $field[ self::PRESET_OPTIONS_KEY ] ) && ! isset( $field[ self::QUICK_EDIT_PROP_KEY ] );
	}

	public static function is_quick_edit( $field ): bool {
		return is_array( $field ) && isset( $field[ self::QUICK_EDIT_PROP_KEY ] ) && ! isset( $field[ self::PRESET_OPTIONS_KEY ] );
	}

	/**
	 * @return array<string, array> Each preset by its definition path, in panel order.
	 */
	public static function get_presets( array $definition ): array {
		return self::get_fields( $definition, fn ( $field ) => self::is_preset( $field ) );
	}

	/**
	 * @return array<string, array> Each quick edit by its definition path, in panel order.
	 */
	public static function get_quick_edits( array $definition ): array {
		return self::get_fields( $definition, fn ( $field ) => self::is_quick_edit( $field ) );
	}

	public static function get_field_path( $section_index, $field_index ): string {
		return implode( '.', [ self::STYLE_KEY, self::SECTIONS_KEY, $section_index, self::FIELDS_KEY, $field_index ] );
	}

	/**
	 * Sections and fields that aren't arrays are left as they are, for validation to report.
	 *
	 * @param array    $sections `style.sections`, changed in place.
	 * @param callable $map      Gets each preset and its path, and returns the preset to keep:
	 *                           `callable(array $preset, string $path): array`.
	 */
	public static function map_presets( array &$sections, callable $map ): void {
		foreach ( $sections as $section_index => &$section ) {
			if ( ! is_array( $section ) || ! is_array( $section[ self::FIELDS_KEY ] ?? null ) ) {
				continue;
			}

			foreach ( $section[ self::FIELDS_KEY ] as $field_index => &$field ) {
				if ( self::is_preset( $field ) ) {
					$field = $map( $field, self::get_field_path( $section_index, $field_index ) );
				}
			}

			unset( $field );
		}

		unset( $section );
	}

	private static function get_fields( array $definition, callable $filter ): array {
		$fields = [];

		foreach ( self::get_sections( $definition ) as $section_index => $section ) {
			$section_fields = is_array( $section ) ? ( $section[ self::FIELDS_KEY ] ?? null ) : null;

			if ( ! is_array( $section_fields ) ) {
				continue;
			}

			foreach ( $section_fields as $field_index => $field ) {
				if ( $filter( $field ) ) {
					$fields[ self::get_field_path( $section_index, $field_index ) ] = $field;
				}
			}
		}

		return $fields;
	}
}
