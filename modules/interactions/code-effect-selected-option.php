<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Selected_Option {
	public static function key_for( string $code ): string {
		return md5( $code );
	}

	public static function keep_selected( array $items ): array {
		return array_map( [ self::class, 'with_selected_option_only' ], $items );
	}

	public static function keep_selected_for_frontend( array $items ): array {
		return array_map( [ self::class, 'with_selected_option_key' ], self::keep_selected( $items ) );
	}

	private static function with_selected_option_only( $item ) {
		$animation_value = $item['value']['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) || ! Code_Effect_Value::is_effect( $animation_value ) ) {
			return $item;
		}

		$code_effect = $animation_value[ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? [];
		$options = $code_effect['value']['options']['value'] ?? [];

		if ( empty( $options ) ) {
			return $item;
		}

		$item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] = self::select( $code_effect, $options );

		return $item;
	}

	private static function select( array $code_effect, array $options ): array {
		$selected = $code_effect['value']['selected']['value'] ?? Code_Effect_Prop_Type::DEFAULT_SELECTED;

		$code_effect['value']['options']['value'] = [ $options[ $selected ] ?? reset( $options ) ];
		$code_effect['value']['selected'] = [
			'$$type' => 'number',
			'value' => Code_Effect_Prop_Type::DEFAULT_SELECTED,
		];

		return $code_effect;
	}

	private static function with_selected_option_key( $item ) {
		$animation_value = $item['value']['animation']['value'] ?? null;

		if ( ! is_array( $animation_value ) || ! Code_Effect_Value::is_effect( $animation_value ) ) {
			return $item;
		}

		$code_effect = $animation_value[ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? [];
		$options = $code_effect['value']['options']['value'] ?? [];

		if ( empty( $options ) ) {
			return $item;
		}

		$option = &$options[0];
		$code = $option['value']['code']['value'] ?? '';

		if ( is_string( $code ) ) {
			$option['value']['key'] = [
				'$$type' => 'string',
				'value' => self::key_for( $code ),
			];
		}

		$item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ]['value']['options']['value'] = $options;

		return $item;
	}
}
