<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Reads the plain value an agent cares about from a stored atomic prop value: the text of a heading,
 * the URL of a link or an image. Values it can't read without rendering (dynamic tags) give null.
 */
class Prop_Value_Reader {
	const TYPE_KEY = '$$type';
	const VALUE_KEY = 'value';
	const DYNAMIC_TYPE = 'dynamic';

	/**
	 * Wrapper types and the key of the inner value that carries their meaning.
	 */
	const INNER_KEYS = [
		'link' => 'destination',
		'image' => 'src',
		'image-src' => 'url',
		'html-v2' => 'content',
		'html-v3' => 'content',
	];

	/**
	 * @param mixed $value
	 */
	public static function read( $value ): ?string {
		if ( is_string( $value ) ) {
			return self::to_text( $value );
		}

		if ( is_int( $value ) || is_float( $value ) ) {
			return (string) $value;
		}

		if ( ! is_array( $value ) ) {
			return null;
		}

		$type = $value[ self::TYPE_KEY ] ?? null;

		if ( null === $type ) {
			return isset( $value['content'] ) ? self::read( $value['content'] ) : null;
		}

		if ( self::DYNAMIC_TYPE === $type ) {
			return null;
		}

		$inner = $value[ self::VALUE_KEY ] ?? null;

		if ( isset( self::INNER_KEYS[ $type ] ) ) {
			return is_array( $inner ) ? self::read( $inner[ self::INNER_KEYS[ $type ] ] ?? null ) : null;
		}

		if ( 'query' === $type ) {
			return self::read_post_link( $inner );
		}

		return self::read( $inner );
	}

	/**
	 * A link to a post stores the post id.
	 */
	private static function read_post_link( $inner ): ?string {
		$id = is_array( $inner ) ? ( $inner['id']['value'] ?? $inner['id'] ?? null ) : null;

		if ( ! is_numeric( $id ) || ! function_exists( 'get_permalink' ) ) {
			return null;
		}

		$url = get_permalink( (int) $id );

		return is_string( $url ) && '' !== $url ? $url : null;
	}

	private static function to_text( string $value ): ?string {
		// The DB-less unit tests run without WordPress, so plain strip_tags() is the fallback there.
		$stripped = function_exists( 'wp_strip_all_tags' ) ? wp_strip_all_tags( $value ) : strip_tags( $value ); // phpcs:ignore WordPress.WP.AlternativeFunctions.strip_tags_strip_tags
		$text = html_entity_decode( $stripped, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		$text = trim( preg_replace( '/\s+/u', ' ', $text ) );

		return '' === $text || '#' === $text ? null : $text;
	}
}
