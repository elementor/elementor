<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy of a site widget is recognised by its root marker: only site widgets use the `elementor/site` id group.
 */
class Site_Widget_Instances {
	public static function is_site_widget_root( array $element_data ): bool {
		return null !== self::get_site_widget_id( $element_data );
	}

	public static function get_site_widget_id( array $element_data ): ?string {
		$marker = Widget_Markers::sanitize_widget( $element_data[ Widget_Markers::WIDGET_KEY ] ?? null );

		return ! empty( $marker ) && Widget_Definition::is_site_group( $marker['id'] ) ? $marker['id'] : null;
	}

	/**
	 * Site widgets belong to a provider (Elementor Pro). Without one, nothing registers their definition, and
	 * copies are unavailable: not rendered and not returned with their content.
	 *
	 * @param array                $element_data
	 * @param array<string, mixed> $definitions_by_id
	 */
	public static function is_unavailable( array $element_data, array $definitions_by_id ): bool {
		$widget_id = self::get_site_widget_id( $element_data );

		return null !== $widget_id && ! isset( $definitions_by_id[ $widget_id ] );
	}

	/**
	 * Whether any post, live or draft, holds a copy of the widget. One `LIKE` scan of the stored element data, so
	 * it's meant for rare admin actions (updating a saved widget), not for rendering. Revisions and autosaves
	 * (`inherit`) aren't copies anyone sees or edits.
	 */
	public static function has_copies( string $widget_id ): bool {
		global $wpdb;

		[ $escaped_slashes, $plain_slashes ] = self::get_marker_patterns( $widget_id );

		$found = $wpdb->get_var( $wpdb->prepare(
			"SELECT 1 FROM {$wpdb->postmeta} AS meta
			INNER JOIN {$wpdb->posts} AS posts ON posts.ID = meta.post_id
			WHERE meta.meta_key = %s
			AND posts.post_status NOT IN ( 'inherit', 'trash', 'auto-draft' )
			AND ( meta.meta_value LIKE %s OR meta.meta_value LIKE %s )
			LIMIT 1",
			Document::ELEMENTOR_DATA_META_KEY,
			$escaped_slashes,
			$plain_slashes
		) );

		return null !== $found;
	}

	/**
	 * Element data is stored with `wp_json_encode()`, which writes `/` as `\/`; importers may store plain slashes.
	 *
	 * @return string[]
	 */
	private static function get_marker_patterns( string $widget_id ): array {
		global $wpdb;

		return array_map(
			fn ( string $id ) => '%' . $wpdb->esc_like( '"id":"' . $id . '"' ) . '%',
			[ str_replace( '/', '\\/', $widget_id ), $widget_id ]
		);
	}
}
