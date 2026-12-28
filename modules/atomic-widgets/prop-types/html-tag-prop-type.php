<?php

namespace Elementor\Modules\AtomicWidgets\PropTypes;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The HTML tag of an atomic container (flexbox, div block, grid).
 *
 * It has its own `$$type` so that versions which don't know the heading, paragraph and inline
 * tags can migrate them back to `div` (see migrations/operations/string-to-html-tag.json).
 * Values still typed `string` (older data, pasted content, older integrations) are accepted
 * and saved with the new type.
 */
class Html_Tag_Prop_Type extends String_Prop_Type {
	const LAYOUT_TAGS = [ 'div', 'header', 'section', 'article', 'aside', 'footer', 'main', 'nav' ];

	const LINK_TAGS = [ 'a', 'button' ];

	const HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

	const PARAGRAPH_TAG = 'p';

	const INLINE_TAG = 'span';

	const BUTTON_TAG = 'button';

	public static function get_key(): string {
		return 'html-tag';
	}

	/**
	 * The tags whose content must be inline (phrasing) content, so the container's children render as `span`.
	 */
	public static function get_phrasing_tags(): array {
		return [ ...self::HEADING_TAGS, self::PARAGRAPH_TAG, self::INLINE_TAG, self::BUTTON_TAG ];
	}

	public static function is_phrasing_tag( ?string $tag ): bool {
		return null !== $tag && in_array( $tag, self::get_phrasing_tags(), true );
	}

	/**
	 * Every tag a container can have, in the order the MCP schema lists them.
	 *
	 * @param array $layout_tags The layout tags this container offers.
	 */
	public static function get_container_tags( array $layout_tags = self::LAYOUT_TAGS ): array {
		return array_values( array_unique( [
			...$layout_tags,
			...self::LINK_TAGS,
			...self::HEADING_TAGS,
			self::PARAGRAPH_TAG,
			self::INLINE_TAG,
		] ) );
	}

	/**
	 * The string prop type behind an element's `tag` prop. The schema wraps props in a union (overridable, dynamic).
	 */
	public static function find_tag_prop_type( $prop_type ): ?String_Prop_Type {
		if ( $prop_type instanceof Union_Prop_Type ) {
			$prop_type = $prop_type->get_prop_type( static::get_key() ) ?? $prop_type->get_prop_type( String_Prop_Type::get_key() );
		}

		return $prop_type instanceof String_Prop_Type ? $prop_type : null;
	}

	/**
	 * Values saved before this type existed are typed `string`.
	 */
	public function accepts_legacy_type( $type ): bool {
		return String_Prop_Type::get_key() === $type;
	}

	protected function is_transformable( $value ): bool {
		return parent::is_transformable( $this->normalize_type( $value ) );
	}

	public function sanitize( $value ) {
		return parent::sanitize( $this->normalize_type( $value ) );
	}

	private function normalize_type( $value ) {
		if ( is_array( $value ) && $this->accepts_legacy_type( $value['$$type'] ?? null ) ) {
			$value['$$type'] = static::get_key();
		}

		return $value;
	}
}
