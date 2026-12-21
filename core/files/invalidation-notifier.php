<?php
namespace Elementor\Core\Files;

use Elementor\Core\Files\CSS\Post as Post_CSS;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Invalidation_Notifier {

	public static function is_active(): bool {
		return Base::is_optimized_css_files_active();
	}

	public static function invalidate_document_css( int $post_id, string $reason ): void {
		$post_css = Post_CSS::create( $post_id );

		if ( ! self::is_active() ) {
			$post_css->delete();

			return;
		}

		$post_css->invalidate();

		self::document( $post_id, $reason );
	}

	public static function document( int $post_id, string $reason ): void {
		if ( ! self::is_active() ) {
			return;
		}

		/**
		 * Document CSS invalidated.
		 *
		 * Fires when the generated CSS of a single document (page, template, popup, kit, etc.)
		 * is invalidated and will be regenerated on its next enqueue. Only available when the
		 * `e_optimized_css_files` experiment is active.
		 *
		 * @since 4.5.0
		 *
		 * @param int    $post_id The ID of the document whose CSS was invalidated.
		 * @param string $reason  Why the CSS was invalidated, e.g. `document_saved`, `local_styles`.
		 */
		do_action( 'elementor/core/files/css_invalidated', $post_id, $reason );
	}

	public static function all( string $reason ): void {
		if ( ! self::is_active() ) {
			return;
		}

		/**
		 * All CSS invalidated.
		 *
		 * Fires when generated CSS that may affect every document is invalidated (cache clear,
		 * global classes, variables, default or base styles, design system sync, etc.).
		 * Fired at most once per request for the same reason. Only available when the
		 * `e_optimized_css_files` experiment is active.
		 *
		 * @since 4.5.0
		 *
		 * @param string $reason Why the CSS was invalidated, e.g. `clear_cache`, `global_classes`.
		 */
		do_action( 'elementor/core/files/css_invalidated_all', $reason );
	}
}
