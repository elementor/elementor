<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Post_Widget_Ids;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Tells the site provider (Elementor Pro) which saved widgets have copies on a post that went live. Pro's
 * `Live_Copies_Publisher` listens and publishes the ones still in progress.
 * Live means the `publish` status: drafts aren't live, and revisions and autosaves are `inherit`.
 */
class Live_Copies_Notifier {
	const ACTION = 'elementor/composite-widgets/site-widgets/copies-went-live';
	const LIVE_STATUS = 'publish';

	/**
	 * Most live posts hold no widget copies, so a stored JSON string without this marker skips the decode.
	 */
	const WIDGET_MARKER_NEEDLE = '"' . Widget_Markers::WIDGET_KEY . '":';

	/**
	 * Watching the data meta also covers writes that skip a document save, like a revision restore or MCP's
	 * publish-document promoting an autosave. `update_post_meta` fires nothing for an unchanged value, so a draft
	 * published as it is comes through the status change instead.
	 */
	const DATA_WRITE_ACTIONS = [ 'added_post_meta', 'updated_post_meta' ];

	public function register_hooks(): void {
		foreach ( self::DATA_WRITE_ACTIONS as $action ) {
			add_action(
				$action,
				fn ( $meta_id, $post_id, $meta_key, $meta_value ) => $this->on_data_written( (int) $post_id, $meta_key, $meta_value ),
				10,
				4
			);
		}

		add_action( 'transition_post_status', fn ( $new_status, $old_status, $post ) => $this->on_status_changed( $new_status, $old_status, $post ), 10, 3 );
	}

	/**
	 * The editor reads the user's autosave instead of the post, so the written value is read, not the document.
	 */
	private function on_data_written( int $post_id, $meta_key, $meta_value ): void {
		if ( Document::ELEMENTOR_DATA_META_KEY !== $meta_key || ! has_action( self::ACTION ) ) {
			return;
		}

		if ( self::LIVE_STATUS === get_post_status( $post_id ) ) {
			$this->notify( $post_id, $meta_value );
		}
	}

	private function on_status_changed( $new_status, $old_status, $post ): void {
		if ( self::LIVE_STATUS !== $new_status || self::LIVE_STATUS === $old_status || ! $post instanceof \WP_Post || ! has_action( self::ACTION ) ) {
			return;
		}

		$this->notify( $post->ID, get_post_meta( $post->ID, Document::ELEMENTOR_DATA_META_KEY, true ) );
	}

	/**
	 * @param int   $post_id
	 * @param mixed $data    The stored elements: a JSON string, or an array when an importer writes one.
	 */
	private function notify( int $post_id, $data ): void {
		if ( is_string( $data ) && false === strpos( $data, self::WIDGET_MARKER_NEEDLE ) ) {
			return;
		}

		$elements = is_string( $data ) ? json_decode( $data, true ) : $data;

		if ( ! is_array( $elements ) ) {
			return;
		}

		$site_widget_ids = array_values( array_filter(
			Post_Widget_Ids::collect_from_elements( $elements ),
			fn ( string $widget_id ) => Widget_Definition::is_site_namespace( $widget_id )
		) );

		if ( ! empty( $site_widget_ids ) ) {
			do_action( self::ACTION, $site_widget_ids, $post_id );
		}
	}
}
