<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keeps the inside of a heading, paragraph, inline or button container valid HTML.
 *
 * Those tags may hold only inline (phrasing) content, so a container rendered with one of them
 * pushes a render context, and the containers, headings and paragraphs inside it render as `span`.
 * A link (`a`) or `button` is kept, unless it would sit inside a button.
 *
 * The editor already writes `span` to the children's settings when the parent's tag changes.
 * This is the safety net for content that didn't go through the editor (the MCP, imports, older data).
 * During a single-element render in the editor the context is empty, so the element's own tag is used.
 */
class Phrasing_Content {
	const CONTEXT_KEY = 'phrasing-content';

	/**
	 * Element types whose markup is inline (phrasing) content, so they can sit inside a heading,
	 * paragraph, inline or button container. Containers, headings and paragraphs render as `span` there.
	 */
	const SAFE_ELEMENT_TYPES = [
		'e-flexbox',
		'e-div-block',
		'e-grid',
		'e-heading',
		'e-paragraph',
		'e-button',
		'e-image',
		'e-svg',
	];

	public static function get_safe_element_types(): array {
		/**
		 * Filters the element types allowed inside a heading, paragraph, inline or button container.
		 *
		 * @param string[] $types Element types whose markup is inline content.
		 */
		return apply_filters( 'elementor/atomic-widgets/phrasing-content/element-types', self::SAFE_ELEMENT_TYPES );
	}

	public static function is_safe_element_type( string $type ): bool {
		return in_array( $type, self::get_safe_element_types(), true );
	}

	/**
	 * @param string $tag       The tag the element renders with.
	 * @param bool   $from_link Whether the tag comes from an active link (`a`, or `button` for an action). A linked
	 *                          element keeps the content it had before these tags existed, so it starts no context.
	 */
	public static function define_context( string $tag, bool $from_link = false ): array {
		$parent = Render_Context::get( self::CONTEXT_KEY );

		// Inside a phrasing container every descendant passes the context on, links included.
		if ( empty( $parent ) && ( $from_link || ! Html_Tag_Prop_Type::is_phrasing_tag( $tag ) ) ) {
			return [];
		}

		return [
			[
				'context_key' => self::CONTEXT_KEY,
				'context' => [
					'tag' => $tag,
					'inside_button' => ! empty( $parent['inside_button'] ) || Html_Tag_Prop_Type::BUTTON_TAG === $tag,
				],
			],
		];
	}

	public static function is_inside_phrasing_container(): bool {
		return ! empty( Render_Context::get( self::CONTEXT_KEY ) );
	}

	public static function resolve_child_tag( string $tag ): string {
		$context = Render_Context::get( self::CONTEXT_KEY );

		if ( empty( $context ) || Html_Tag_Prop_Type::INLINE_TAG === $tag ) {
			return $tag;
		}

		if ( in_array( $tag, Html_Tag_Prop_Type::LINK_TAGS, true ) && empty( $context['inside_button'] ) ) {
			return $tag;
		}

		return Html_Tag_Prop_Type::INLINE_TAG;
	}
}
