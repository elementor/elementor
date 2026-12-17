<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Style_Preset_Rules {
	const DEFAULTS_KEY = 'defaults';
	const REPLACED_KEYS = [ 'appearance', 'quick_edit' ];
	const PRESET_DEFAULT_KEY = 'default';
	const OPTION_STYLES_KEY = 'styles';

	/**
	 * Each option adds a class per part it styles to the widget's CSS file, which every page using the widget loads,
	 * so the number of choices is capped.
	 */
	const MAX_PRESETS = 5;
	const MAX_OPTIONS_PER_PRESET = 6;

	private Variable_References $variable_references;
	private Style_Props_Rules $style_props_rules;
	private Widget_Style_Rules $widget_style_rules;
	private Parse_Errors $errors;
	private array $parts = [];

	public function __construct( Variable_References $variable_references, Style_Props_Rules $style_props_rules, Widget_Style_Rules $widget_style_rules ) {
		$this->variable_references = $variable_references;
		$this->style_props_rules = $style_props_rules;
		$this->widget_style_rules = $widget_style_rules;
	}

	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		$this->errors = $errors;
		$this->parts = $parts;

		$style = $definition['style'] ?? [];

		if ( isset( $style[ self::DEFAULTS_KEY ] ) ) {
			$this->widget_style_rules->validate(
				$style[ self::DEFAULTS_KEY ],
				'style.' . self::DEFAULTS_KEY,
				$this->parts,
				Definition_Error_Codes::TEMPLATE_STYLE_INVALID,
				$this->errors
			);
		}

		$this->validate_replaced_keys( $style );
		$this->validate_sections( $this->get_sections( $style ) );

		if ( Widget_Definition::SOURCE_CODE === $definition['source'] ) {
			$this->validate_no_variable_references( $style );
		}
	}

	/**
	 * Presets and quick edits live in `style.sections`; the old keys fail instead of being ignored, so a definition
	 * written for the old shape doesn't silently lose its presets.
	 */
	private function validate_replaced_keys( array $style ): void {
		foreach ( self::REPLACED_KEYS as $key ) {
			if ( isset( $style[ $key ] ) ) {
				$this->errors->add( "style.{$key}", Definition_Error_Codes::STYLE_SECTION_INVALID );
			}
		}
	}

	private function validate_no_variable_references( array $style ): void {
		foreach ( [ self::DEFAULTS_KEY, Style_Sections::SECTIONS_KEY ] as $key ) {
			if ( ! is_array( $style[ $key ] ?? null ) ) {
				continue;
			}

			foreach ( $this->variable_references->find_paths( $style[ $key ], "style.{$key}" ) as $reference_path ) {
				$this->errors->add( $reference_path, Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
			}
		}
	}

	private function get_sections( array $style ): array {
		$key = Style_Sections::SECTIONS_KEY;

		if ( ! isset( $style[ $key ] ) ) {
			return [];
		}

		if ( ! is_array( $style[ $key ] ) ) {
			$this->errors->add( "style.{$key}", Definition_Error_Codes::STYLE_SECTION_INVALID );
			return [];
		}

		return $style[ $key ];
	}

	/**
	 * Preset ids are unique across sections: a copy stores one choice per preset id (`widget.values.presets`). Section
	 * titles, and quick edit labels inside a section, are unique too: patch mode matches them by title and label, and
	 * the editor keeps a section's open state by its title.
	 */
	private function validate_sections( array $sections ): void {
		$preset_ids = [];
		$titles = [];
		$preset_count = 0;

		foreach ( $sections as $section_index => $section ) {
			$section_path = "style.sections.{$section_index}";

			if ( ! $this->is_valid_section( $section ) ) {
				$this->errors->add( $section_path, Definition_Error_Codes::STYLE_SECTION_INVALID );
				continue;
			}

			if ( ! $this->is_first_use( $titles, $section[ Style_Sections::SECTION_TITLE_KEY ] ) ) {
				$this->errors->add( $section_path, Definition_Error_Codes::STYLE_SECTION_INVALID );
			}

			$quick_edit_labels = [];

			foreach ( $section[ Style_Sections::FIELDS_KEY ] as $field_index => $field ) {
				$path = Style_Sections::get_field_path( $section_index, $field_index );

				if ( Style_Sections::is_preset( $field ) ) {
					++$preset_count;
					$this->validate_preset_id( $field, $path, $preset_ids );
					$this->validate_preset( $field, $path );
				} elseif ( Style_Sections::is_quick_edit( $field ) ) {
					$this->validate_quick_edit( $field, $path );
					$this->validate_quick_edit_label( $field, $path, $quick_edit_labels );
				} else {
					$this->errors->add( $path, Definition_Error_Codes::STYLE_FIELD_INVALID );
				}
			}
		}

		if ( $preset_count > self::MAX_PRESETS ) {
			$this->errors->add( 'style.' . Style_Sections::SECTIONS_KEY, Definition_Error_Codes::PRESETS_LIMIT_EXCEEDED );
		}
	}

	private function validate_quick_edit_label( array $quick_edit, string $path, array &$labels ): void {
		$label = $quick_edit['label'] ?? null;

		if ( is_string( $label ) && ! $this->is_first_use( $labels, $label ) ) {
			$this->errors->add( "{$path}.label", Definition_Error_Codes::QUICK_EDIT_INVALID );
		}
	}

	private function is_first_use( array &$seen, string $value ): bool {
		if ( isset( $seen[ $value ] ) ) {
			return false;
		}

		$seen[ $value ] = true;

		return true;
	}

	private function is_valid_section( $section ): bool {
		$title = is_array( $section ) ? ( $section[ Style_Sections::SECTION_TITLE_KEY ] ?? null ) : null;

		$fields = is_array( $section ) ? ( $section[ Style_Sections::FIELDS_KEY ] ?? null ) : null;

		return is_string( $title ) && '' !== $title && is_array( $fields ) && ! empty( $fields );
	}

	/**
	 * Preset and option ids become part of the class names copies render, so they follow the part name pattern.
	 */
	private function validate_preset_id( array $preset, string $path, array &$preset_ids ): void {
		$preset_id = $preset['id'] ?? null;

		if ( ! $this->is_valid_id( $preset_id ) || in_array( $preset_id, $preset_ids, true ) ) {
			$this->errors->add( "{$path}.id", Definition_Error_Codes::PRESET_STYLE_INVALID );
			return;
		}

		$preset_ids[] = $preset_id;
	}

	private function validate_preset( $preset, string $path ): void {
		$options = is_array( $preset ) ? ( $preset['options'] ?? null ) : null;

		if ( ! is_array( $options ) || empty( $options ) ) {
			$this->errors->add( $path, Definition_Error_Codes::PRESET_STYLE_INVALID );
			return;
		}

		if ( count( $options ) > self::MAX_OPTIONS_PER_PRESET ) {
			$this->errors->add( "{$path}.options", Definition_Error_Codes::PRESET_OPTIONS_LIMIT_EXCEEDED );
		}

		$option_ids = [];

		foreach ( $options as $option_index => $option ) {
			$option_path = "{$path}.options.{$option_index}";
			$option_id = is_array( $option ) ? ( $option['id'] ?? null ) : null;

			if ( ! $this->is_valid_id( $option_id ) || in_array( $option_id, $option_ids, true ) ) {
				$this->errors->add( "{$option_path}.id", Definition_Error_Codes::PRESET_STYLE_INVALID );
			} else {
				$option_ids[] = $option_id;
			}

			$this->validate_option_styles( $option, $option_path );
		}

		if ( ! in_array( $preset[ self::PRESET_DEFAULT_KEY ] ?? null, $option_ids, true ) ) {
			$this->errors->add( "{$path}." . self::PRESET_DEFAULT_KEY, Definition_Error_Codes::PRESET_DEFAULT_INVALID );
		}
	}

	private function validate_option_styles( $option, string $option_path ): void {
		$styles = is_array( $option ) ? ( $option[ self::OPTION_STYLES_KEY ] ?? null ) : null;
		$styles_path = "{$option_path}." . self::OPTION_STYLES_KEY;

		if ( ! is_array( $styles ) ) {
			$this->errors->add( $styles_path, Definition_Error_Codes::PRESET_STYLE_INVALID );
			return;
		}

		$this->widget_style_rules->validate( $styles, $styles_path, $this->parts, Definition_Error_Codes::PRESET_STYLE_INVALID, $this->errors );
	}

	private function is_valid_id( $id ): bool {
		return is_string( $id ) && (bool) preg_match( Widget_Markers::PART_PATTERN, $id );
	}

	private function validate_quick_edit( $quick_edit, string $path ): void {
		$style_prop = is_array( $quick_edit ) ? ( $quick_edit['style_prop'] ?? null ) : null;

		if ( ! $this->style_props_rules->is_known_prop( $style_prop ) ) {
			$this->errors->add( $path, Definition_Error_Codes::QUICK_EDIT_INVALID );
			return;
		}

		$targets = $quick_edit['targets'] ?? null;

		if ( ! is_array( $targets ) ) {
			$this->errors->add( "{$path}.targets", Definition_Error_Codes::QUICK_EDIT_INVALID );
			return;
		}

		foreach ( $targets as $index => $part ) {
			if ( ! is_string( $part ) || ! isset( $this->parts[ $part ] ) ) {
				$this->errors->add( "{$path}.targets.{$index}", Definition_Error_Codes::TARGET_PART_NOT_FOUND );
			}
		}
	}
}
