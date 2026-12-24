<?php

namespace Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Source_Store {
	const POST_TYPE = 'e_effect_code';
	const CODE_META_KEY = '_e_effect_code';

	private static array $known_ids = [];

	public static function register_post_type(): void {
		register_post_type( self::POST_TYPE, [
			'public' => false,
			'rewrite' => false,
			'query_var' => false,
			'supports' => [],
			'can_export' => true,
			'delete_with_user' => false,
		] );
	}

	public static function hash_for( string $code ): string {
		return hash( 'sha256', $code );
	}

	public static function put( string $code ): ?string {
		if ( '' === $code || ! Code_Prop_Type::is_within_max_length( $code ) ) {
			return null;
		}

		$hash = self::hash_for( $code );

		if ( self::get( $hash ) === $code ) {
			return $hash;
		}

		$id = self::find_id( $hash ) ?? self::insert_record( $hash );

		if ( null === $id ) {
			return null;
		}

		update_post_meta( $id, self::CODE_META_KEY, wp_slash( $code ) );

		return self::get( $hash ) === $code ? $hash : null;
	}

	private static function insert_record( string $hash ): ?int {
		$id = wp_insert_post( [
			'post_type' => self::POST_TYPE,
			'post_status' => 'publish',
			'post_name' => $hash,
			'post_title' => $hash,
		], true );

		if ( is_wp_error( $id ) || ! $id ) {
			return null;
		}

		self::$known_ids[ $hash ] = (int) $id;

		return self::$known_ids[ $hash ];
	}

	public static function has( string $hash ): bool {
		return Code_Ref_Prop_Type::is_valid_hash( $hash ) && null !== self::find_id( $hash );
	}

	public static function get( string $hash ): ?string {
		if ( ! Code_Ref_Prop_Type::is_valid_hash( $hash ) ) {
			return null;
		}

		$id = self::find_id( $hash );

		if ( null === $id ) {
			return null;
		}

		$code = get_post_meta( $id, self::CODE_META_KEY, true );

		return is_string( $code ) && self::hash_for( $code ) === $hash ? $code : null;
	}

	private static function find_id( string $hash ): ?int {
		if ( isset( self::$known_ids[ $hash ] ) && self::POST_TYPE === get_post_type( self::$known_ids[ $hash ] ) ) {
			return self::$known_ids[ $hash ];
		}

		$ids = get_posts( [
			'post_type' => self::POST_TYPE,
			'name' => $hash,
			'post_status' => 'any',
			'posts_per_page' => 1,
			'fields' => 'ids',
			'no_found_rows' => true,
		] );

		if ( empty( $ids ) ) {
			return null;
		}

		self::$known_ids[ $hash ] = (int) $ids[0];

		return self::$known_ids[ $hash ];
	}
}
