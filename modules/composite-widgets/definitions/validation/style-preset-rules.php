<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Style_Preset_Rules {
	const DEFAULTS_KEY = 'defaults';
	const APPEARANCE_KEY = 'appearance';
	const QUICK_EDIT_KEY = 'quick_edit';
	const PRESET_DEFAULT_KEY = 'default';
	const OPTION_STYLES_KEY = 'styles';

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

		$appearance = $this->get_list( $style, self::APPEARANCE_KEY );
		$quick_edit = $this->get_list( $style, self::QUICK_EDIT_KEY );

		$this->validate_appearance( $appearance );

		foreach ( $quick_edit as $index => $quick_edit_entry ) {
			$this->validate_quick_edit( $quick_edit_entry, "style.quick_edit.{$index}" );
		}

		if ( Widget_Definition::SOURCE_CODE === $definition['source'] ) {
			$this->validate_no_variable_references( $style );
		}
	}

	private function validate_no_variable_references( array $style ): void {
		foreach ( [ self::DEFAULTS_KEY, self::APPEARANCE_KEY ] as $key ) {
			if ( ! is_array( $style[ $key ] ?? null ) ) {
				continue;
			}

			foreach ( $this->variable_references->find_paths( $style[ $key ], "style.{$key}" ) as $reference_path ) {
				$this->errors->add( $reference_path, Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
			}
		}
	}

	private function get_list( array $style, string $key ): array {
		if ( ! isset( $style[ $key ] ) ) {
			return [];
		}

		if ( ! is_array( $style[ $key ] ) ) {
			$this->errors->add( "style.{$key}", Definition_Error_Codes::DEFINITION_INVALID );
			return [];
		}

		return $style[ $key ];
	}

	/**
	 * Preset and option ids become part of the class names copies render, so they follow the part name pattern.
	 */
	private function validate_appearance( array $appearance ): void {
		$preset_ids = [];

		foreach ( $appearance as $index => $preset ) {
			$path = "style.appearance.{$index}";
			$preset_id = is_array( $preset ) ? ( $preset['id'] ?? null ) : null;

			if ( ! $this->is_valid_id( $preset_id ) || in_array( $preset_id, $preset_ids, true ) ) {
				$this->errors->add( "{$path}.id", Definition_Error_Codes::PRESET_STYLE_INVALID );
			} else {
				$preset_ids[] = $preset_id;
			}

			$this->validate_preset( $preset, $path );
		}
	}

	private function validate_preset( $preset, string $path ): void {
		$options = is_array( $preset ) ? ( $preset['options'] ?? null ) : null;

		if ( ! is_array( $options ) || empty( $options ) ) {
			$this->errors->add( $path, Definition_Error_Codes::PRESET_STYLE_INVALID );
			return;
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

		if ( ! is_array( $styles ) || empty( $styles ) ) {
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
