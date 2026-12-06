<?php

namespace Elementor\Modules\Interactions\Validators;

use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

abstract class Effect_Value {
	abstract protected static function get_effect(): string;

	abstract protected static function get_key(): string;

	abstract protected static function get_prop_type(): Prop_Type;

	public static function is_valid( array $animation_value ): bool {
		$effect_value = $animation_value['effect']['value'] ?? null;

		if ( static::get_effect() !== $effect_value ) {
			return true;
		}

		if ( ! isset( $animation_value[ static::get_key() ] ) ) {
			return false;
		}

		$props_parser = Props_Parser::make( [
			static::get_key() => static::get_prop_type(),
		] );

		$result = $props_parser->parse( [ static::get_key() => $animation_value[ static::get_key() ] ] );

		return $result->is_valid();
	}
}
