<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Core\Base\Document;
use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\Interactions\Code_Effect_Authoring;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Code effects are dropped by any document save that is not marked with `Code_Effect_Authoring::run()`.
 * MCP abilities that write elements must save through `elements_preserving_live_status()`, or wrap their own
 * save in `Code_Effect_Authoring::run()`, otherwise the code effects they apply are stripped.
 */
class Document_Mutation_Save {

	/**
	 * @return Document|\WP_Error
	 */
	public static function elements_preserving_live_status(
		Document_Mutator $mutator,
		Document $document,
		array $elements
	) {
		return self::ensure_document( Code_Effect_Authoring::run(
			fn() => $mutator->save_as_draft( $document, $elements, true )
		) );
	}

	/**
	 * @return Document|\WP_Error
	 */
	public static function settings_preserving_live_status(
		Document_Mutator $mutator,
		Document $document,
		array $settings
	) {
		return self::ensure_document( $mutator->save_settings_preserving_live_status( $document, $settings ) );
	}

	public static function is_staged( Document $document ): bool {
		$post = $document->get_post();

		return $post && (int) $post->ID !== (int) $document->get_main_id();
	}

	/**
	 * @return Document|\WP_Error
	 */
	private static function ensure_document( $result ) {
		if ( is_wp_error( $result ) ) {
			return $result;
		}

		if ( ! $result instanceof Document ) {
			return new \WP_Error(
				'elementor_save_failed',
				__( 'Could not save document.', 'elementor' ),
				[ 'status' => \WP_Http::INTERNAL_SERVER_ERROR ]
			);
		}

		return $result;
	}
}
