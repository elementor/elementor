<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Files {
	const DIRECTORY = 'code-effects';
	const EXTENSION = 'js';

	const CUSTOMIZATION_KEY = 'code-effects';
	const CUSTOMIZATION_IMPORT = 'import';

	const REF_PATTERN = '/code-ref\\\\*",\\\\*"value\\\\*":\\\\*"([0-9a-f]{64})/';

	public static function is_import_confirmed( $customization ): bool {
		return is_array( $customization )
			&& ! empty( $customization[ self::CUSTOMIZATION_KEY ][ self::CUSTOMIZATION_IMPORT ] )
			&& Code_Effect_Authoring::can_author();
	}

	public static function collect_hashes( $data ): array {
		$encoded = wp_json_encode( $data );

		if ( ! is_string( $encoded ) || false === strpos( $encoded, 'code-ref' ) ) {
			return [];
		}

		preg_match_all( self::REF_PATTERN, $encoded, $matches );

		return array_values( array_unique( $matches[1] ) );
	}

	public static function collect_hashes_from_export_files( array $files ): array {
		if ( isset( $files['path'] ) ) {
			$files = [ $files ];
		}

		$hashes = [];

		foreach ( $files as $file ) {
			if ( is_array( $file['data'] ?? null ) ) {
				$hashes = array_merge( $hashes, self::collect_hashes( $file['data'] ) );
			}
		}

		return array_values( array_unique( $hashes ) );
	}

	public static function build_export_files( array $hashes ): array {
		$files = [];

		foreach ( $hashes as $hash ) {
			$code = Code_Effect_Source_Store::get( $hash );

			if ( null !== $code ) {
				$files[ self::get_relative_path( $hash ) ] = $code;
			}
		}

		return $files;
	}

	public static function get_relative_path( string $hash ): string {
		return self::DIRECTORY . '/' . $hash . '.' . self::EXTENSION;
	}

	public static function directory_has_files( string $extracted_directory ): bool {
		return [] !== self::list_files( $extracted_directory );
	}

	public static function import_from_directory( string $extracted_directory ): array {
		$result = [
			'created' => [],
			'skipped' => [],
			'failed' => [],
		];

		foreach ( self::list_files( $extracted_directory ) as $hash => $path ) {
			$code = (string) file_get_contents( $path );

			if ( Code_Effect_Source_Store::hash_for( $code ) !== $hash ) {
				$result['failed'][] = $hash;

				continue;
			}

			if ( Code_Effect_Source_Store::has( $hash ) ) {
				$result['skipped'][] = $hash;

				continue;
			}

			if ( Code_Effect_Source_Store::put( $code ) === $hash ) {
				$result['created'][] = $hash;
			} else {
				$result['failed'][] = $hash;
			}
		}

		return $result;
	}

	private static function list_files( string $extracted_directory ): array {
		$pattern = trailingslashit( $extracted_directory ) . self::DIRECTORY . '/*.' . self::EXTENSION;
		$files = [];

		foreach ( glob( $pattern ) ?: [] as $path ) {
			$hash = basename( $path, '.' . self::EXTENSION );

			if ( Props\Code_Ref_Prop_Type::is_valid_hash( $hash ) && is_file( $path ) ) {
				$files[ $hash ] = $path;
			}
		}

		return $files;
	}
}
