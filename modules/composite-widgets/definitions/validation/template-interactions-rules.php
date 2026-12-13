<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions;
use Elementor\Modules\Interactions\Validation;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Checks a node's interactions envelope (after `Template_Interactions` resolved plain items) with the
 * page save's own `Validation`, so a bad definition fails at registration instead of losing items on save.
 */
class Template_Interactions_Rules {
	public function validate( array $node, string $path, Parse_Errors $errors ): void {
		if ( ! array_key_exists( Template_Interactions::KEY, $node ) ) {
			return;
		}

		$interactions_path = "{$path}." . Template_Interactions::KEY;
		$items = $node[ Template_Interactions::KEY ][ Template_Interactions::ITEMS_KEY ] ?? null;

		if ( ! is_array( $items ) || ! wp_is_numeric_array( $items ) ) {
			$errors->add( $interactions_path, Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
			return;
		}

		if ( count( $items ) > Validation::MAX_NUMBER_OF_INTERACTIONS ) {
			$errors->add( $interactions_path, Definition_Error_Codes::TEMPLATE_INTERACTIONS_TOO_MANY );
		}

		foreach ( $this->find_invalid_indexes( $items ) as $index ) {
			$errors->add( "{$interactions_path}." . Template_Interactions::ITEMS_KEY . ".{$index}", Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
		}
	}

	/**
	 * Each item is saved as its own element, so a dropped element names the invalid item. The items are also
	 * the stored code: a definition's code effects are its own, so only their shape is checked.
	 *
	 * @return int[]
	 */
	private function find_invalid_indexes( array $items ): array {
		$elements = array_map(
			fn ( $item, $index ) => [
				'id' => (string) $index,
				Template_Interactions::KEY => [ Template_Interactions::ITEMS_KEY => [ $item ] ],
			],
			$items,
			array_keys( $items )
		);

		$stored_items = array_values( array_filter( $items, 'is_array' ) );
		$sanitized = ( new Validation( $stored_items ) )->sanitize( [ 'elements' => $elements ] );

		return array_keys( array_filter(
			$sanitized['elements'],
			fn ( array $element ) => empty( $element[ Template_Interactions::KEY ] )
		) );
	}
}
