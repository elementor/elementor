<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Inside a heading, paragraph, inline or button container, saves containers, headings and paragraphs with the
 * `span` tag. The editor already does this when the tag changes; this covers every other way content is saved
 * (MCP, REST, import, templates), so the stored tags match what the front end renders.
 *
 * It only changes tags. Block content placed inside such a container is left out by Nesting_Save_Guard (see Nesting_Guard),
 * unless it was already saved there.
 */
class Phrasing_Save_Normalizer {

	const FIELD_ELEMENTS = 'elements';

	const ACTION_LINK_GROUP = 'action';

	public function register(): void {
		// Before Nesting_Save_Guard (100), after the filters that rebuild element data.
		add_filter( 'elementor/document/save/data', [ $this, 'filter_save_data' ], 90, 2 );
	}

	public function filter_save_data( $data, $document ) {
		if ( ! is_array( $data ) || ! $document instanceof Document ) {
			return $data;
		}

		if ( empty( $data[ self::FIELD_ELEMENTS ] ) || ! is_array( $data[ self::FIELD_ELEMENTS ] ) ) {
			return $data;
		}

		$data[ self::FIELD_ELEMENTS ] = $this->normalize( $data[ self::FIELD_ELEMENTS ] );

		return $data;
	}

	/**
	 * @param array      $elements       Element data, as saved.
	 * @param array|null $phrasing_parent The closest phrasing ancestor: [ 'inside_button' => bool ], or null.
	 */
	public function normalize( array $elements, ?array $phrasing_parent = null ): array {
		foreach ( $elements as $index => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( null !== $phrasing_parent ) {
				$element = $this->make_inline( $element, $phrasing_parent );
			}

			$tag = $this->get_rendered_tag( $element );
			$context = $this->get_children_context( $tag, $this->has_active_link( $element ), $phrasing_parent );

			if ( ! empty( $element[ self::FIELD_ELEMENTS ] ) && is_array( $element[ self::FIELD_ELEMENTS ] ) ) {
				$element[ self::FIELD_ELEMENTS ] = $this->normalize( $element[ self::FIELD_ELEMENTS ], $context );
			}

			$elements[ $index ] = $element;
		}

		return $elements;
	}

	/**
	 * A linked element (`a`, or `button` for an action) keeps the content it had, so only a chosen tag starts the
	 * context; inside one, every element passes it on.
	 */
	private function get_children_context( ?string $tag, bool $from_link, ?array $phrasing_parent ): ?array {
		if ( null === $phrasing_parent && ( $from_link || ! Html_Tag_Prop_Type::is_phrasing_tag( $tag ) ) ) {
			return null;
		}

		return [
			'inside_button' => ! empty( $phrasing_parent['inside_button'] ) || Html_Tag_Prop_Type::BUTTON_TAG === $tag,
		];
	}

	private function make_inline( array $element, array $phrasing_parent ): array {
		$tag_prop_type = $this->get_inline_tag_prop_type( $element );

		if ( ! $tag_prop_type ) {
			return $element;
		}

		$tag = $this->extract_string( $element['settings']['tag'] ?? null ) ?? $tag_prop_type->get_default()['value'] ?? null;
		$allowed = empty( $phrasing_parent['inside_button'] )
			? [ Html_Tag_Prop_Type::INLINE_TAG, ...Html_Tag_Prop_Type::LINK_TAGS ]
			: [ Html_Tag_Prop_Type::INLINE_TAG ];

		if ( in_array( $tag, $allowed, true ) ) {
			return $element;
		}

		$element['settings'] = is_array( $element['settings'] ?? null ) ? $element['settings'] : [];
		$element['settings']['tag'] = $tag_prop_type::generate( Html_Tag_Prop_Type::INLINE_TAG );

		return $element;
	}

	/**
	 * The element's `tag` prop type, when that tag can be `span` (containers, e-heading, e-paragraph).
	 */
	private function get_inline_tag_prop_type( array $element ): ?String_Prop_Type {
		$type = $element['widgetType'] ?? $element['elType'] ?? null;

		if ( ! is_string( $type ) || '' === $type ) {
			return null;
		}

		$class = 'widget' === ( $element['elType'] ?? null )
			? Plugin::$instance->widgets_manager->get_widget_types( $type )
			: Plugin::$instance->elements_manager->get_element_types( $type );

		if ( ! $class || ! method_exists( $class, 'get_props_schema' ) ) {
			return null;
		}

		$tag_prop_type = Html_Tag_Prop_Type::find_tag_prop_type( $class::get_props_schema()['tag'] ?? null );

		if ( ! $tag_prop_type ) {
			return null;
		}

		$enum = $tag_prop_type->get_enum();

		return is_array( $enum ) && in_array( Html_Tag_Prop_Type::INLINE_TAG, $enum, true ) ? $tag_prop_type : null;
	}

	private function has_active_link( array $element ): bool {
		return ! empty( $element['settings']['link']['value']['destination'] ?? null );
	}

	/**
	 * The tag an atomic container renders with: an active link wins, then its tag setting.
	 */
	private function get_rendered_tag( array $element ): ?string {
		$destination = $element['settings']['link']['value']['destination'] ?? null;

		if ( $this->has_active_link( $element ) ) {
			$group = $destination['value']['group'] ?? null;
			$group = $this->extract_string( $group ) ?? $group;

			return self::ACTION_LINK_GROUP === $group ? Html_Tag_Prop_Type::BUTTON_TAG : 'a';
		}

		return $this->extract_string( $element['settings']['tag'] ?? null );
	}

	private function extract_string( $value ): ?string {
		if ( is_array( $value ) && isset( $value['value'] ) && is_string( $value['value'] ) ) {
			return $value['value'];
		}

		return is_string( $value ) ? $value : null;
	}
}
