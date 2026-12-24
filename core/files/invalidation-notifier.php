<?php
namespace Elementor\Core\Files;

use Elementor\Core\Files\CSS\Post as Post_CSS;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Invalidation_Notifier {

	private static bool $suppressed = false;

	public static function is_active(): bool {
		return Base::is_optimized_css_files_active();
	}

	public static function suppress( callable $callback ): void {
		$was_suppressed = self::$suppressed;
		self::$suppressed = true;

		try {
			$callback();
		} finally {
			self::$suppressed = $was_suppressed;
		}
	}

	public static function invalidate_document_css( int $post_id, string $reason ): void {
		$post_css = Post_CSS::create( $post_id );

		if ( ! self::is_active() ) {
			$post_css->delete();

			return;
		}

		$post_css->invalidate();

		if ( wp_is_post_autosave( $post_id ) || 'publish' !== get_post_status( $post_id ) ) {
			return;
		}

		self::document( $post_id, $reason );
	}

	public static function document( int $post_id, string $reason ): void {
		self::fire( $post_id, $reason );
	}

	public static function all( string $reason ): void {
		self::fire( null, $reason );
	}

	private static function fire( ?int $post_id, string $reason ): void {
		if ( self::$suppressed || ! self::is_active() ) {
			return;
		}

		/**
		 * Generated CSS invalidated.
		 *
		 * Fires whenever Elementor invalidates generated CSS, regardless of what triggered it
		 * (a document save, the Clear Files & Data tool, WP-CLI, global classes, atomic styles, etc.).
		 * Only available when the `e_optimized_css_files` experiment is active.
		 *
		 * @since 4.5.0
		 *
		 * @param int|null $post_id The ID of the document whose CSS was invalidated, or null when the
		 *                          invalidation is not tied to a single existing document (site-wide
		 *                          events, deleted entries).
		 * @param string   $reason  Why the CSS was invalidated, e.g. `document_saved`, `clear_cache`.
		 */
		do_action( 'elementor/core/files/css_invalidated', $post_id, $reason );
	}
}
