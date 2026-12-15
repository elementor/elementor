<?php

namespace Elementor\Modules\Interactions\Code_Effects\Utils;

use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effects_Element_Transformer {
	public static function collect_ref_ids_from_elements( array $elements ): array {
		$ids = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$ids = array_merge( $ids, self::collect_ref_ids_from_interactions( $element['interactions'] ?? null ) );
			$ids = array_merge( $ids, self::collect_ref_ids_from_elements( $element['elements'] ?? [] ) );
		}

		return array_values( array_unique( array_filter( $ids ) ) );
	}

	public static function remap_ref_ids_in_elements( array $elements, array $id_map ): array {
		return self::walk_elements( $elements, function ( array $element ) use ( $id_map ) {
			if ( ! isset( $element['interactions'] ) ) {
				return $element;
			}

			$element['interactions'] = self::remap_ref_ids_in_interactions( $element['interactions'], $id_map );

			return $element;
		} );
	}

	private static function collect_ref_ids_from_interactions( $interactions ): array {
		$decoded = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		if ( ! is_array( $decoded ) || empty( $decoded['items'] ) || ! is_array( $decoded['items'] ) ) {
			return [];
		}

		$ids = [];

		foreach ( $decoded['items'] as $item ) {
			$ref = self::get_ref_from_item( $item );

			if ( $ref ) {
				$ids[] = $ref;
			}
		}

		return $ids;
	}

	private static function remap_ref_ids_in_interactions( $interactions, array $id_map ) {
		$decoded = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		if ( ! is_array( $decoded ) || empty( $decoded['items'] ) || ! is_array( $decoded['items'] ) ) {
			return $interactions;
		}

		foreach ( $decoded['items'] as &$item ) {
			$ref = self::get_ref_from_item( $item );

			if ( ! $ref || ! isset( $id_map[ $ref ] ) ) {
				continue;
			}

			$item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ]['value']['ref']['value'] = $id_map[ $ref ];
		}
		unset( $item );

		return wp_json_encode( $decoded );
	}

	private static function get_ref_from_item( $item ): ?string {
		if ( ! is_array( $item ) ) {
			return null;
		}

		$animation_value = $item['value']['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) || ! Code_Effect_Value::is_effect( $animation_value ) ) {
			return null;
		}

		$ref = $animation_value[ Code_Effect_Prop_Type::ANIMATION_KEY ]['value']['ref']['value'] ?? null;

		return is_string( $ref ) && '' !== $ref ? $ref : null;
	}

	private static function walk_elements( array $elements, callable $mutate ): array {
		foreach ( $elements as &$element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$element = $mutate( $element );

			if ( ! empty( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$element['elements'] = self::walk_elements( $element['elements'], $mutate );
			}
		}
		unset( $element );

		return $elements;
	}
}
