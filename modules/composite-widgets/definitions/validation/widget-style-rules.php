<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Parsers\Style_Parser;
use Elementor\Modules\AtomicWidgets\Styles\Style_Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Style_Rules {
	const VARIANTS_KEY = 'variants';
	const PARSED_STYLE_TYPE = 'class';
	const PARSED_STYLE_LABEL = 'widget';

	private Style_Props_Rules $style_props_rules;
	private ?Style_Parser $style_parser = null;

	public function __construct( Style_Props_Rules $style_props_rules ) {
		$this->style_props_rules = $style_props_rules;
	}

	public function validate( $part_styles, string $path, array $parts, string $error_code, Parse_Errors $errors ): void {
		if ( ! is_array( $part_styles ) ) {
			$errors->add( $path, $error_code );
			return;
		}

		foreach ( $part_styles as $part => $style ) {
			$style_path = "{$path}.{$part}";

			if ( ! is_string( $part ) || ! isset( $parts[ $part ] ) ) {
				$errors->add( $style_path, Definition_Error_Codes::TARGET_PART_NOT_FOUND );
				continue;
			}

			if ( ! is_array( $style ) || ! is_array( $style[ self::VARIANTS_KEY ] ?? null ) ) {
				$errors->add( $style_path, $error_code );
				continue;
			}

			$this->validate_style( $part, $style, $style_path, $error_code, $errors );
		}
	}

	private function validate_style( string $part, array $style, string $style_path, string $error_code, Parse_Errors $errors ): void {
		$result = $this->get_style_parser()->parse( [
			'id' => $part,
			'type' => self::PARSED_STYLE_TYPE,
			'label' => self::PARSED_STYLE_LABEL,
			self::VARIANTS_KEY => $style[ self::VARIANTS_KEY ],
		] );

		foreach ( $result->errors()->all() as $error ) {
			$errors->add( "{$style_path}.{$error['key']}", $error_code );
		}

		foreach ( $style[ self::VARIANTS_KEY ] as $index => $variant ) {
			$this->validate_variant( $variant, "{$style_path}.variants.{$index}", $error_code, $errors );
		}
	}

	private function validate_variant( $variant, string $variant_path, string $error_code, Parse_Errors $errors ): void {
		$breakpoint = $variant['meta']['breakpoint'] ?? null;

		if ( is_string( $breakpoint ) && ! $this->style_props_rules->is_known_breakpoint( $breakpoint ) ) {
			$errors->add( "{$variant_path}.meta.breakpoint", $error_code );
		}

		if ( is_array( $variant['props'] ?? null ) ) {
			$this->style_props_rules->validate_known_props( $variant['props'], "{$variant_path}.props", $errors, $error_code );
		}
	}

	private function get_style_parser(): Style_Parser {
		if ( null === $this->style_parser ) {
			$this->style_parser = Style_Parser::make( Style_Schema::get() )->with_strict_props();
		}

		return $this->style_parser;
	}
}
