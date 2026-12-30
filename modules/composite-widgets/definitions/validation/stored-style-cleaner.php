<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Drops the styling this version can't use from a stored definition, such as a CSS property a newer version added.
 * Malformed structures are left for validation to report.
 */
class Stored_Style_Cleaner {
	private Style_Props_Rules $style_props_rules;

	public function __construct( Style_Props_Rules $style_props_rules ) {
		$this->style_props_rules = $style_props_rules;
	}

	public function clean( array $definition ): array {
		$style = $definition[ Style_Sections::STYLE_KEY ] ?? null;

		if ( ! is_array( $style ) ) {
			return $definition;
		}

		if ( isset( $style[ Style_Preset_Rules::DEFAULTS_KEY ] ) ) {
			$style[ Style_Preset_Rules::DEFAULTS_KEY ] = $this->clean_part_styles( $style[ Style_Preset_Rules::DEFAULTS_KEY ] );
		}

		if ( is_array( $style[ Style_Sections::SECTIONS_KEY ] ?? null ) ) {
			Style_Sections::map_presets( $style[ Style_Sections::SECTIONS_KEY ], fn ( array $preset ) => $this->clean_preset( $preset ) );
			$style[ Style_Sections::SECTIONS_KEY ] = $this->drop_unknown_quick_edits( $style[ Style_Sections::SECTIONS_KEY ] );
		}

		$definition[ Style_Sections::STYLE_KEY ] = $style;

		return $definition;
	}

	private function clean_preset( array $preset ): array {
		if ( ! is_array( $preset[ Style_Sections::PRESET_OPTIONS_KEY ] ) ) {
			return $preset;
		}

		foreach ( $preset[ Style_Sections::PRESET_OPTIONS_KEY ] as &$option ) {
			if ( isset( $option[ Style_Preset_Rules::OPTION_STYLES_KEY ] ) ) {
				$option[ Style_Preset_Rules::OPTION_STYLES_KEY ] = $this->clean_part_styles( $option[ Style_Preset_Rules::OPTION_STYLES_KEY ] );
			}
		}

		unset( $option );

		return $preset;
	}

	private function clean_part_styles( $part_styles ) {
		if ( ! is_array( $part_styles ) ) {
			return $part_styles;
		}

		foreach ( $part_styles as &$style ) {
			if ( is_array( $style[ Widget_Style_Rules::VARIANTS_KEY ] ?? null ) ) {
				$style[ Widget_Style_Rules::VARIANTS_KEY ] = $this->clean_variants( $style[ Widget_Style_Rules::VARIANTS_KEY ] );
			}
		}

		unset( $style );

		return $part_styles;
	}

	private function clean_variants( array $variants ): array {
		$known_variants = array_filter( $variants, fn ( $variant ) => ! $this->is_for_unknown_condition( $variant ) );

		return array_values( array_map( fn ( $variant ) => $this->clean_props( $variant ), $known_variants ) );
	}

	/**
	 * The whole variant goes: without its breakpoint or state, its values would apply everywhere.
	 */
	private function is_for_unknown_condition( $variant ): bool {
		$breakpoint = $variant['meta']['breakpoint'] ?? null;
		$state = $variant['meta']['state'] ?? null;

		$is_unknown_breakpoint = is_string( $breakpoint ) && ! $this->style_props_rules->is_known_breakpoint( $breakpoint );
		$is_unknown_state = is_string( $state ) && ! Style_States::is_valid_state( $state );

		return $is_unknown_breakpoint || $is_unknown_state;
	}

	private function clean_props( $variant ) {
		if ( is_array( $variant['props'] ?? null ) ) {
			$variant['props'] = array_filter(
				$variant['props'],
				fn ( $value, $style_prop ) => $this->style_props_rules->is_valid_prop( $style_prop, $value ),
				ARRAY_FILTER_USE_BOTH
			);
		}

		return $variant;
	}

	private function drop_unknown_quick_edits( array $sections ): array {
		foreach ( $sections as $index => $section ) {
			$fields = $section[ Style_Sections::FIELDS_KEY ] ?? null;

			if ( ! is_array( $fields ) ) {
				continue;
			}

			$known_fields = array_filter( $fields, fn ( $field ) => ! $this->is_unknown_quick_edit( $field ) );

			if ( count( $known_fields ) === count( $fields ) ) {
				continue;
			}

			if ( empty( $known_fields ) ) {
				unset( $sections[ $index ] );
				continue;
			}

			$sections[ $index ][ Style_Sections::FIELDS_KEY ] = array_values( $known_fields );
		}

		return array_values( $sections );
	}

	private function is_unknown_quick_edit( $field ): bool {
		if ( ! Style_Sections::is_quick_edit( $field ) ) {
			return false;
		}

		$style_prop = $field[ Style_Sections::QUICK_EDIT_PROP_KEY ];

		return is_string( $style_prop ) && ! $this->style_props_rules->is_known_prop( $style_prop );
	}
}
