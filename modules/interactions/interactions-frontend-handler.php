<?php

namespace Elementor\Modules\Interactions;

use Elementor\Plugin;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Handles frontend-specific interaction logic including:
 * - Collecting interactions from document elements during render
 * - Outputting interaction data as JSON in the page footer
 *
 * This class is responsible for the frontend rendering pipeline of interactions,
 * working with the Interactions_Collector for data storage and Adapter for data transformation.
 */
class Interactions_Frontend_Handler {
	const FRONTEND_DATA_FILTER = 'elementor/interactions/frontend_data';
	const CONFIG_FILTER = 'elementor/interactions/config';

	/**
	 * @var callable|null
	 */
	private $config_provider;

	public function __construct( $config_provider = null ) {
		$this->config_provider = is_callable( $config_provider ) ? $config_provider : null;
	}

	/**
	 * Collect interactions from document elements during frontend render.
	 *
	 * This method is hooked to 'elementor/frontend/builder_content_data' filter
	 * to capture interactions from all documents (header, footer, post content)
	 * as they are rendered.
	 *
	 * @param array $elements_data The document's elements data.
	 * @param int   $post_id       The document's post ID.
	 * @return array The unmodified elements data (pass-through filter).
	 */
	public function collect_document_interactions( $elements_data, $post_id ) {
		// Only collect on frontend, not in editor
		if ( Plugin::$instance->editor->is_edit_mode() ) {
			return $elements_data;
		}

		if ( empty( $elements_data ) || ! is_array( $elements_data ) ) {
			return $elements_data;
		}

		$interactions_postmeta = new Interactions_Postmeta();
		$cached_rows = $interactions_postmeta->load_content( $post_id );

		if ( empty( $cached_rows ) ) {
			$cached_rows = $interactions_postmeta->process_content( $post_id, [
				'elements' => $elements_data,
			] );
		}

		$collector = Interactions_Collector::instance();
		foreach ( $cached_rows as $element_id => $interactions ) {
			$collector->register( $element_id, Untrusted_Code_Effects::remove( $interactions, (int) $post_id ) );
		}

		return $elements_data;
	}

	/**
	 * Output collected interaction data as a JSON script tag in the footer.
	 *
	 * This method is hooked to 'wp_footer' to output all collected interactions
	 * as a centralized JSON data block that the frontend JavaScript can consume.
	 */
	public function print_interactions_data() {
		// Only output on frontend, not in editor
		if ( Plugin::$instance->editor->is_edit_mode() ) {
			return;
		}

		$elements_with_interactions = $this->elements_with_interactions();

		if ( empty( $elements_with_interactions ) ) {
			return;
		}

		$this->enqueue_interactions_assets( $elements_with_interactions );

		$this->print_json_script( Module::SCRIPT_ID_INTERACTIONS_DATA, $elements_with_interactions );

		$config = $this->get_interactions_config();

		if ( ! empty( $config ) ) {
			$this->print_json_script( Module::SCRIPT_ID_INTERACTIONS_CONFIG, $config );
		}
	}

	private function print_json_script( string $id, array $data ) {
		$json = wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP );

		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON data is already encoded
		echo '<script type="application/json" id="' . $id . '">' . $json . '</script>';
	}

	private function elements_with_interactions() {
		$all_interactions = [];

		foreach ( Interactions_Collector::instance()->get_all() as $element_id => $interactions ) {
			$all_interactions[ $element_id ] = is_array( $interactions )
				? Code_Effect_Selected_Option::keep_selected( $interactions )
				: $interactions;
		}

		$elements_with_interactions = [];

		foreach ( $all_interactions as $element_id => $interactions ) {
			$elements_with_interactions[] = [
				'elementId' => $element_id,
				'dataId' => $element_id,
				'interactions' => $interactions,
			];
		}

		return apply_filters( self::FRONTEND_DATA_FILTER, $elements_with_interactions );
	}

	private function get_interactions_config() {
		$config = $this->config_provider ? call_user_func( $this->config_provider ) : [];

		return apply_filters( self::CONFIG_FILTER, $config );
	}

	private function enqueue_interactions_assets( array $elements_with_interactions ) {
		Motion_Build::require_build( Motion_Build::for_interactions( $elements_with_interactions ) );

		wp_enqueue_script( Module::HANDLE_MOTION_JS );
		wp_enqueue_script( Module::HANDLE_FRONTEND );
	}
}
