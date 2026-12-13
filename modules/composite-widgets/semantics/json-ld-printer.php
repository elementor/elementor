<?php

namespace Elementor\Modules\CompositeWidgets\Semantics;

use Elementor\Core\Base\Document;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Prints the semantic records of the widget instances on the current singular page as one JSON-LD block.
 *
 * Prototype scope: the main document only, not headers, footers or other templates on the page.
 */
class Json_Ld_Printer {
	const ENABLED_FILTER = 'elementor/composite-widgets/semantics/print_json_ld';
	const PRINT_PRIORITY = 20;

	/**
	 * @var callable(): array<string, array> Widget id => compiled semantics.
	 */
	private $get_semantics_by_widget;

	public function __construct( callable $get_semantics_by_widget ) {
		$this->get_semantics_by_widget = $get_semantics_by_widget;
	}

	public function register_hooks(): void {
		add_action( 'wp_footer', fn () => $this->maybe_print(), self::PRINT_PRIORITY );
	}

	public function build_for_post( int $post_id ): ?array {
		$document = Plugin::$instance->documents->get( $post_id );

		if ( ! $document instanceof Document || ! $document->is_built_with_elementor() ) {
			return null;
		}

		$semantics_by_widget = ( $this->get_semantics_by_widget )();

		if ( empty( $semantics_by_widget ) ) {
			return null;
		}

		$elements = $document->get_elements_data();

		return Semantic_Records::to_json_ld(
			Semantic_Records::collect( is_array( $elements ) ? $elements : [], $semantics_by_widget )
		);
	}

	private function maybe_print(): void {
		if ( ! is_singular() || is_preview() || ! apply_filters( self::ENABLED_FILTER, true ) ) {
			return;
		}

		$json_ld = $this->build_for_post( (int) get_queried_object_id() );

		if ( null === $json_ld ) {
			return;
		}

		$json = wp_json_encode( $json_ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP );

		if ( false === $json ) {
			return;
		}

		echo '<script type="application/ld+json" data-elementor-semantics>' . $json . '</script>' . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON with HEX_TAG cannot close the script element.
	}
}
