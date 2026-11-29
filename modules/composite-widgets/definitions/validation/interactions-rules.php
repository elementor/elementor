<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Each entry adds a section for one part to the widget's Interactions tab. The root's own interactions
 * are always shown first, and slot content is never indexed as a part, so neither can be a target.
 */
class Interactions_Rules {
	const INTERACTIONS_KEY = 'interactions';

	public function validate( array $definition, array $parts, Parse_Errors $errors ): void {
		$root_part = $definition['template'][ Widget_Markers::PART_KEY ] ?? null;
		$seen_parts = [];

		foreach ( $definition[ self::INTERACTIONS_KEY ] ?? [] as $index => $entry ) {
			$path = self::INTERACTIONS_KEY . ".{$index}";
			$label = is_array( $entry ) ? ( $entry['label'] ?? null ) : null;
			$part = is_array( $entry ) ? ( $entry['part'] ?? null ) : null;

			if ( ! is_string( $label ) || '' === $label || ! is_string( $part ) ) {
				$errors->add( $path, Definition_Error_Codes::INTERACTIONS_INVALID );
				continue;
			}

			$error_code = $this->get_part_error_code( $part, $parts, $root_part, $seen_parts );

			if ( null !== $error_code ) {
				$errors->add( "{$path}.part", $error_code );
			}

			$seen_parts[ $part ] = true;
		}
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
