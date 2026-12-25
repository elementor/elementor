<?php

namespace Elementor\Modules\Mcp\Preview;

use Elementor\Core\Base\Document;
use Elementor\Core\Base\Elements_Iteration_Actions\Assets;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Cache;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Public_Preview_Handler {

	const SNAPSHOT_META_KEYS = [
		Document::ELEMENTOR_DATA_META_KEY,
		Document::PAGE_META_KEY,
		Document::BUILT_WITH_ELEMENTOR_META_KEY,
		Document::TYPE_META_KEY,
		'_elementor_version',
		'_elementor_pro_version',
		Custom_Attributes_Trust::LAST_EDITOR_META_KEY,
	];

	const RENDER_STATE_META_KEYS = [
		Post_CSS::META_KEY,
		Document::CACHE_META_KEY,
		Assets::ASSETS_META_KEY,
		Interactions_Postmeta::META_KEY,
	];

	const CSS_PRINT_METHOD_PRE_OPTION = 'pre_option_elementor_css_print_method';
	const CSS_PRINT_METHOD_INTERNAL = 'internal';

	private ?int $active_post_id = null;
	private ?int $active_revision_id = null;
	private array $previewed_meta = [];

	public function register(): void {
		add_action( 'parse_request', [ $this, 'maybe_activate' ], 1 );
	}

	public function maybe_activate( \WP $wp ): void {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$raw_token = isset( $_GET[ Preview_Token::QUERY_ARG ] ) ? sanitize_text_field( wp_unslash( $_GET[ Preview_Token::QUERY_ARG ] ) ) : '';

		if ( '' === $raw_token ) {
			return;
		}

		$claims = Preview_Token::decode( $raw_token, Preview_Token::secret() );

		if ( null === $claims ) {
			return;
		}

		if ( Preview_Token::is_expired( $claims, time() ) ) {
			return;
		}

		if ( ! $this->is_valid_post( $claims['post_id'] ) ) {
			return;
		}

		if ( ! $this->is_valid_revision( $claims['post_id'], $claims['revision_id'] ) ) {
			return;
		}

		$this->active_post_id = $claims['post_id'];
		$this->active_revision_id = $claims['revision_id'];
		$this->prime_previewed_meta( $claims['revision_id'] );

		/**
		 * Fires when a public preview request is accepted, before its main query is set.
		 *
		 * @param \WP_Post $post The previewed post.
		 */
		do_action( 'elementor/mcp/preview/activated', get_post( $claims['post_id'] ) );

		$this->rewrite_main_query( $wp, $claims['post_id'] );
		$this->install_render_filters();
		$this->send_privacy_headers();
	}

	private function is_valid_post( int $post_id ): bool {
		if ( $post_id <= 0 ) {
			return false;
		}

		$post = get_post( $post_id );

		if ( ! $post || 'revision' === $post->post_type ) {
			return false;
		}

		$document = Plugin::$instance->documents->get( $post_id );

		return $document && $document->is_built_with_elementor();
	}

	private function is_valid_revision( int $post_id, int $revision_id ): bool {
		$revision = get_post( $revision_id );

		if ( ! $revision || 'revision' !== $revision->post_type ) {
			return false;
		}

		return (int) $revision->post_parent === $post_id;
	}

	private function rewrite_main_query( \WP $wp, int $post_id ): void {
		$post = get_post( $post_id );

		if ( ! $post ) {
			return;
		}

		$query_vars = [
			'p' => $post_id,
			'post_type' => $post->post_type,
			'post_status' => [ 'publish', 'draft', 'pending', 'private', 'future', 'auto-draft' ],
		];

		/**
		 * Filters the main query of a public preview request.
		 *
		 * Documents that are not rendered on their own URL, such as site parts, can render
		 * inside another page instead. The previewed document still reads its snapshot meta.
		 *
		 * @param array    $query_vars Main query vars for the previewed post.
		 * @param \WP_Post $post       The previewed post.
		 */
		$wp->query_vars = apply_filters( 'elementor/mcp/preview/query_vars', $query_vars, $post );
	}

	private function install_render_filters(): void {
		add_filter( 'get_post_metadata', [ $this, 'filter_post_metadata' ], 10, 4 );
		add_filter( 'add_post_metadata', [ $this, 'filter_write_post_metadata' ], 10, 4 );
		add_filter( 'update_post_metadata', [ $this, 'filter_write_post_metadata' ], 10, 4 );
		add_filter( 'delete_post_metadata', [ $this, 'filter_delete_post_metadata' ], 10, 3 );
		add_filter( 'posts_results', [ $this, 'filter_posts_results' ], 10, 1 );
		add_filter( 'the_preview', [ $this, 'filter_the_preview' ], 10, 1 );
		add_action( 'elementor/css-file/before_enqueue', [ $this, 'maybe_print_css_inline' ], 10, 1 );
		add_action( 'elementor/css-file/after_enqueue', [ $this, 'restore_css_print_method' ], 10, 0 );

		Atomic_Styles_Manager::instance()->render_in_request();
	}

	public function maybe_print_css_inline( $css_file ): void {
		if ( ! $css_file instanceof Post_CSS || ! $this->is_active_post( $css_file->get_post_id() ) ) {
			return;
		}

		add_filter( self::CSS_PRINT_METHOD_PRE_OPTION, [ $this, 'filter_css_print_method' ] );
	}

	public function restore_css_print_method(): void {
		remove_filter( self::CSS_PRINT_METHOD_PRE_OPTION, [ $this, 'filter_css_print_method' ] );
	}

	public function filter_css_print_method(): string {
		return self::CSS_PRINT_METHOD_INTERNAL;
	}

	public function filter_post_metadata( $value, $object_id, $meta_key, $single ) {
		if ( ! $this->is_active_post( $object_id ) ) {
			return $value;
		}

		if ( ! array_key_exists( $meta_key, $this->previewed_meta ) && ! $this->is_render_state_key( $meta_key ) ) {
			return $value;
		}

		$values = $this->previewed_meta[ $meta_key ] ?? [];

		if ( empty( $values ) ) {
			return $single ? [ '' ] : [];
		}

		return $values;
	}

	public function filter_write_post_metadata( $check, $object_id, $meta_key, $meta_value ) {
		if ( ! $this->is_previewed_meta_key( $object_id, $meta_key ) ) {
			return $check;
		}

		$this->previewed_meta[ $meta_key ] = [ $meta_value ];

		return true;
	}

	public function filter_delete_post_metadata( $check, $object_id, $meta_key ) {
		if ( ! $this->is_previewed_meta_key( $object_id, $meta_key ) ) {
			return $check;
		}

		$this->previewed_meta[ $meta_key ] = [];

		return true;
	}

	private function prime_previewed_meta( int $revision_id ): void {
		foreach ( self::SNAPSHOT_META_KEYS as $meta_key ) {
			$values = get_post_meta( $revision_id, $meta_key, false );

			if ( is_array( $values ) && ! empty( $values ) ) {
				$this->previewed_meta[ $meta_key ] = $values;
			}
		}
	}

	private function is_previewed_meta_key( $object_id, $meta_key ): bool {
		return $this->is_active_post( $object_id )
			&& ( in_array( $meta_key, self::SNAPSHOT_META_KEYS, true ) || $this->is_render_state_key( $meta_key ) );
	}

	private function is_render_state_key( $meta_key ): bool {
		return in_array( $meta_key, self::RENDER_STATE_META_KEYS, true )
			|| ( is_string( $meta_key ) && Migrations_Cache::is_state_meta_key( $meta_key ) );
	}

	private function is_active_post( $object_id ): bool {
		return null !== $this->active_post_id && (int) $object_id === $this->active_post_id;
	}

	public function filter_posts_results( $posts ) {
		if ( ! is_array( $posts ) || null === $this->active_post_id ) {
			return $posts;
		}

		foreach ( $posts as $post ) {
			if ( isset( $post->ID ) && $this->is_active_post( $post->ID ) ) {
				$post->post_status = 'publish';
			}
		}

		return $posts;
	}

	public function filter_the_preview( $post ) {
		if ( isset( $post->ID ) && $this->is_active_post( $post->ID ) ) {
			$post->post_status = 'publish';
		}

		return $post;
	}

	private function send_privacy_headers(): void {
		if ( headers_sent() ) {
			return;
		}

		header( 'X-Robots-Tag: noindex, nofollow, noarchive' );
		header( 'Cache-Control: private, no-store, max-age=0' );
		header( 'Referrer-Policy: no-referrer' );
	}
}
