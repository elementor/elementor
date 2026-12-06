<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity;
use Elementor\Modules\AtomicWidgets\Utils\Utils;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The widget ids whose copies a post holds, cached per post so a page doesn't walk its element tree on every request.
 * Embedded documents (theme builder templates, popups, loop items, components) are rendered posts of their own, so
 * each is looked up separately.
 */
class Post_Widget_Ids {
	const CACHE_ROOT_KEY = 'composite-widgets-post-widget-ids';

	private Cache_Validity $cache_validity;

	public function __construct() {
		$this->cache_validity = new Cache_Validity();
	}

	public function register_hooks(): void {
		add_action( 'elementor/document/after_save', fn ( Document $document ) => $this->invalidate( [ $document->get_main_id() ] ) );
		add_action( 'elementor/core/files/clear_cache', fn () => $this->invalidate() );
	}

	/**
	 * @param array<int|string> $post_ids
	 * @return string[]
	 */
	public function get_for_posts( array $post_ids ): array {
		$widget_ids = [];

		foreach ( $post_ids as $post_id ) {
			$widget_ids = array_merge( $widget_ids, $this->get( (string) $post_id ) );
		}

		return array_values( array_unique( $widget_ids ) );
	}

	/**
	 * The editor and preview read the user's autosave, which mustn't replace the published post's entry.
	 *
	 * @return string[]
	 */
	public function get( string $post_id ): array {
		if ( Plugin::$instance->preview->is_editor_or_preview() ) {
			return $this->collect( $post_id );
		}

		$path = [ self::CACHE_ROOT_KEY, $post_id ];

		if ( $this->cache_validity->is_valid( $path ) ) {
			return (array) $this->cache_validity->get_meta( $path );
		}

		$widget_ids = $this->collect( $post_id );

		$this->cache_validity->validate( $path, $widget_ids );

		return $widget_ids;
	}

	/**
	 * @param array<int|string>|null $post_ids Every post when null.
	 */
	public function invalidate( ?array $post_ids = null ): void {
		if ( null === $post_ids ) {
			$this->cache_validity->invalidate( [ self::CACHE_ROOT_KEY ] );

			return;
		}

		foreach ( $post_ids as $post_id ) {
			$this->cache_validity->invalidate( [ self::CACHE_ROOT_KEY, (string) $post_id ] );
		}
	}

	private function collect( string $post_id ): array {
		$widget_ids = [];

		Utils::traverse_post_elements( $post_id, function ( $element_data ) use ( &$widget_ids ) {
			$widget_marker = Widget_Markers::sanitize_widget( $element_data[ Widget_Markers::WIDGET_KEY ] ?? null );

			if ( ! empty( $widget_marker ) ) {
				$widget_ids[ $widget_marker['id'] ] = true;
			}
		} );

		return array_keys( $widget_ids );
	}
}
