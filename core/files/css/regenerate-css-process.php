<?php
namespace Elementor\Core\Files\CSS;

use Elementor\Core\Base\BackgroundProcess\WP_Background_Process;
use Elementor\Core\Base\Document as Document_Base;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Regenerate_CSS_Process extends WP_Background_Process {

	const DEFAULT_BATCH_SIZE = 10;

	protected $prefix = 'elementor';

	protected $action = 'regenerate_css';

	public function start() {
		while ( ! $this->is_queue_empty() ) {
			$this->cancel_process();
		}

		$this->push_to_queue( [
			'last_post_id' => 0,
			'priority_done' => false,
		] );

		return $this->save()->dispatch();
	}

	protected function task( $item ) {
		if ( 'internal' === get_option( 'elementor_css_print_method' ) ) {
			return false;
		}

		$last_post_id = isset( $item['last_post_id'] ) ? (int) $item['last_post_id'] : 0;
		$priority_done = ! empty( $item['priority_done'] );

		if ( ! $priority_done ) {
			foreach ( $this->get_priority_post_ids() as $priority_post_id ) {
				$this->regenerate_post_css( $priority_post_id );
			}

			$priority_done = true;
		}

		$batch_size = (int) apply_filters( 'elementor/core/files/regenerate_css/batch_size', self::DEFAULT_BATCH_SIZE );
		$batch_size = max( 1, $batch_size );

		$post_ids = $this->get_next_post_ids( $last_post_id, $batch_size );

		if ( empty( $post_ids ) ) {
			return false;
		}

		foreach ( $post_ids as $post_id ) {
			$this->regenerate_post_css( (int) $post_id );
			$last_post_id = (int) $post_id;

			if ( $this->time_exceeded() || $this->memory_exceeded() ) {
				break;
			}
		}

		return [
			'last_post_id' => $last_post_id,
			'priority_done' => $priority_done,
		];
	}

	protected function complete() {
		parent::complete();

		do_action( 'elementor/core/files/after_generate_css' );
	}

	private function get_priority_post_ids() {
		$ids = [];

		$active_kit_id = (int) Plugin::$instance->kits_manager->get_active_id();
		if ( $active_kit_id > 0 ) {
			$ids[] = $active_kit_id;
		}

		$front_page_id = (int) get_option( 'page_on_front' );
		if ( $front_page_id > 0 && ! in_array( $front_page_id, $ids, true ) ) {
			$ids[] = $front_page_id;
		}

		return $ids;
	}

	private function get_next_post_ids( $last_post_id, $limit ) {
		global $wpdb;

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		return $wpdb->get_col(
			$wpdb->prepare(
				"SELECT DISTINCT p.ID
				FROM {$wpdb->posts} p
				INNER JOIN {$wpdb->postmeta} pm ON p.ID = pm.post_id
				WHERE pm.meta_key = %s
					AND p.post_status IN ( 'publish', 'private' )
					AND p.ID > %d
				ORDER BY p.ID ASC
				LIMIT %d",
				Document_Base::BUILT_WITH_ELEMENTOR_META_KEY,
				$last_post_id,
				$limit
			)
		);
	}

	private function regenerate_post_css( $post_id ) {
		$css_file = Post_CSS::create( $post_id );

		if ( $this->is_css_file_ready( $css_file, $post_id ) ) {
			return;
		}

		$document = Plugin::$instance->documents->get_doc_for_frontend( $post_id );

		if ( ! $document ) {
			return;
		}

		$css_file->update();
	}

	private function is_css_file_ready( Post_CSS $css_file, $post_id ) {
		$meta = get_post_meta( $post_id, Post_CSS::META_KEY, true );

		if ( ! is_array( $meta ) || Post_CSS::CSS_STATUS_FILE !== ( $meta['status'] ?? '' ) ) {
			return false;
		}

		return file_exists( $css_file->get_path() );
	}
}
