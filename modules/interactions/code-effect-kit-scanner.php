<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Kit_Scanner {
	const INTERACTIONS_KEY = 'interactions';

	public static function directory_has_code_effects( string $directory ): bool {
		if ( ! is_dir( $directory ) ) {
			return false;
		}

		$files = new \RecursiveIteratorIterator( new \RecursiveDirectoryIterator( $directory, \FilesystemIterator::SKIP_DOTS ) );

		foreach ( $files as $file ) {
			if ( 'json' === strtolower( $file->getExtension() ) && self::json_has_code_effects( (string) file_get_contents( $file->getPathname() ) ) ) {
				return true;
			}
		}

		return false;
	}

	public static function json_has_code_effects( string $json ): bool {
		if ( false === strpos( $json, self::INTERACTIONS_KEY ) ) {
			return false;
		}

		$decoded = json_decode( $json, true );

		return is_array( $decoded ) && self::node_has_code_effects( $decoded );
	}

	private static function node_has_code_effects( array $node ): bool {
		if ( array_key_exists( self::INTERACTIONS_KEY, $node ) && self::interactions_have_code_effects( $node[ self::INTERACTIONS_KEY ] ) ) {
			return true;
		}

		foreach ( $node as $value ) {
			if ( is_array( $value ) && self::node_has_code_effects( $value ) ) {
				return true;
			}

			if ( is_string( $value ) && self::json_has_code_effects( $value ) ) {
				return true;
			}
		}

		return false;
	}

	private static function interactions_have_code_effects( $interactions ): bool {
		foreach ( Interactions_Decoder::get_items( $interactions ) as $item ) {
			$animation_value = is_array( $item ) ? ( $item['value']['animation']['value'] ?? null ) : null;

			if ( is_array( $animation_value ) && Code_Effect_Value::is_effect( $animation_value ) ) {
				return true;
			}
		}

		return false;
	}
}
