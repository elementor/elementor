<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Code_Refs {
	public static function store_in_elements( $elements ) {
		return self::map_elements( $elements, fn( array $items ) => self::map_items( $items, [ self::class, 'store_option_code' ] ) );
	}

	public static function inline_in_elements( $elements ) {
		return self::map_elements( $elements, fn( array $items ) => self::map_items( $items, [ self::class, 'inline_option_code' ] ) );
	}

	public static function remove_code_effects( $elements ) {
		return self::map_elements( $elements, fn( array $items ) => array_values( array_filter( $items, fn( $item ) => ! self::is_code_effect_item( $item ) ) ) );
	}

	public static function remove_unstored_code_effects( $elements ) {
		return self::map_elements( $elements, fn( array $items ) => array_values( array_filter( $items, fn( $item ) => ! self::is_code_effect_item( $item ) || self::has_only_stored_code( $item ) ) ) );
	}

	public static function inline_in_items( array $items ): array {
		return self::map_items( $items, [ self::class, 'inline_option_code' ] );
	}

	public static function has_unstored_code( $elements ): bool {
		if ( ! is_array( $elements ) ) {
			return false;
		}

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			foreach ( Interactions_Decoder::get_items( $element['interactions'] ?? null ) as $item ) {
				if ( self::is_code_effect_item( $item ) && ! self::has_only_stored_code( $item ) ) {
					return true;
				}
			}

			if ( self::has_unstored_code( $element['elements'] ?? null ) ) {
				return true;
			}
		}

		return false;
	}

	public static function has_code( $elements ): bool {
		if ( ! is_array( $elements ) ) {
			return false;
		}

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			foreach ( Interactions_Decoder::get_items( $element['interactions'] ?? null ) as $item ) {
				if ( self::is_code_effect_item( $item ) ) {
					return true;
				}
			}

			if ( self::has_code( $element['elements'] ?? null ) ) {
				return true;
			}
		}

		return false;
	}

	private static function is_code_effect_item( $item ): bool {
		$animation_value = is_array( $item ) ? ( $item['value']['animation']['value'] ?? null ) : null;

		return is_array( $animation_value ) && Code_Effect_Value::is_effect( $animation_value );
	}

	public static function get_option_hash( $option ): ?string {
		$code = $option['value']['code'] ?? null;

		if ( Code_Ref_Prop_Type::is_ref( $code ) ) {
			return $code['value'];
		}

		$inline = is_array( $code ) && Code_Prop_Type::get_key() === ( $code['$$type'] ?? null ) ? ( $code['value'] ?? null ) : null;

		return is_string( $inline ) && '' !== $inline ? Code_Effect_Source_Store::hash_for( $inline ) : null;
	}

	public static function has_unknown_ref( array $item ): bool {
		foreach ( self::get_options( $item ) as $option ) {
			$code = $option['value']['code'] ?? null;

			if ( is_array( $code ) && Code_Ref_Prop_Type::get_key() === ( $code['$$type'] ?? null ) && ! ( Code_Ref_Prop_Type::is_ref( $code ) && Code_Effect_Source_Store::has( $code['value'] ) ) ) {
				return true;
			}
		}

		return false;
	}

	public static function has_only_stored_code( array $item ): bool {
		$options = self::get_options( $item );

		if ( empty( $options ) ) {
			return false;
		}

		foreach ( $options as $option ) {
			$hash = self::get_option_hash( $option );

			if ( null === $hash || ! Code_Effect_Source_Store::has( $hash ) ) {
				return false;
			}
		}

		return true;
	}

	private static function get_options( array $item ): array {
		$code_effect = $item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? null;
		$options = is_array( $code_effect ) ? ( $code_effect['value']['options']['value'] ?? [] ) : [];

		return is_array( $options ) ? $options : [];
	}

	private static function store_option_code( $option ) {
		$code = $option['value']['code'] ?? null;

		if ( ! is_array( $code ) || Code_Prop_Type::get_key() !== ( $code['$$type'] ?? null ) || ! is_string( $code['value'] ?? null ) ) {
			return $option;
		}

		$hash = Code_Effect_Source_Store::put( $code['value'] );

		if ( null !== $hash ) {
			$option['value']['code'] = Code_Ref_Prop_Type::make_ref( $hash );
		}

		return $option;
	}

	private static function inline_option_code( $option ) {
		$code = $option['value']['code'] ?? null;

		if ( ! Code_Ref_Prop_Type::is_ref( $code ) ) {
			return $option;
		}

		$source = Code_Effect_Source_Store::get( $code['value'] );

		if ( null !== $source ) {
			$option['value']['code'] = [
				'$$type' => Code_Prop_Type::get_key(),
				'value' => $source,
			];
		}

		return $option;
	}

	private static function map_elements( $elements, callable $map_items ) {
		if ( ! is_array( $elements ) ) {
			return $elements;
		}

		foreach ( $elements as $index => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element['interactions'] ) ) {
				$elements[ $index ]['interactions'] = self::map_interactions( $element['interactions'], $map_items );
			}

			if ( isset( $element['elements'] ) ) {
				$elements[ $index ]['elements'] = self::map_elements( $element['elements'], $map_items );
			}
		}

		return $elements;
	}

	private static function map_interactions( $interactions, callable $map_items ) {
		$decoded = Interactions_Decoder::decode( $interactions );

		if ( null === $decoded || ! is_array( $decoded['items'] ?? null ) ) {
			return $interactions;
		}

		if ( 'array' === ( $decoded['items']['$$type'] ?? null ) ) {
			$decoded['items']['value'] = $map_items( is_array( $decoded['items']['value'] ?? null ) ? $decoded['items']['value'] : [] );
		} else {
			$decoded['items'] = $map_items( $decoded['items'] );
		}

		return is_string( $interactions ) ? wp_json_encode( $decoded, JSON_HEX_TAG | JSON_HEX_AMP ) : $decoded;
	}

	private static function map_items( array $items, callable $map_option ): array {
		return array_map( fn( $item ) => self::map_item( $item, $map_option ), $items );
	}

	private static function map_item( $item, callable $map_option ) {
		$animation_value = is_array( $item ) ? ( $item['value']['animation']['value'] ?? null ) : null;

		if ( ! is_array( $animation_value ) || ! Code_Effect_Value::is_effect( $animation_value ) ) {
			return $item;
		}

		$options = self::get_options( $item );

		if ( empty( $options ) ) {
			return $item;
		}

		$item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ]['value']['options']['value'] = array_map( $map_option, $options );

		return $item;
	}
}
