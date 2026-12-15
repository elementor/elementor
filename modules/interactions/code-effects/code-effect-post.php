<?php

namespace Elementor\Modules\Interactions\Code_Effects;

use WP_Post;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effect_Post {
	const META_KEY_ID = '_elementor_code_effect_id';
	const META_KEY_DATA = '_elementor_code_effect';

	private WP_Post $post;

	private function __construct( WP_Post $post ) {
		$this->post = $post;
	}

	public static function from_post_id( int $post_id ): ?self {
		$post = get_post( $post_id );

		if ( ! $post || Code_Effect_Post_Type::CPT !== $post->post_type ) {
			return null;
		}

		return new self( $post );
	}

	public static function find_by_entity_id( string $entity_id ): ?self {
		$posts = get_posts( [
			'post_type' => Code_Effect_Post_Type::CPT,
			'post_status' => 'publish',
			'posts_per_page' => 1,
			'meta_key' => self::META_KEY_ID,
			'meta_value' => $entity_id,
			'fields' => 'ids',
		] );

		if ( empty( $posts ) ) {
			return null;
		}

		return self::from_post_id( (int) $posts[0] );
	}

	public function get_post_id(): int {
		return $this->post->ID;
	}

	public function get_entity_id(): string {
		$id = get_post_meta( $this->post->ID, self::META_KEY_ID, true );

		return is_string( $id ) ? $id : '';
	}

	public function get_name(): string {
		return $this->post->post_title;
	}

	public function get_document_id(): ?int {
		$parent = (int) $this->post->post_parent;

		return $parent > 0 ? $parent : null;
	}

	public function get_scope(): string {
		return $this->get_document_id() ? Code_Effects_Repository::SCOPE_LOCAL : Code_Effects_Repository::SCOPE_GLOBAL;
	}

	public function get_payload(): array {
		$data = get_post_meta( $this->post->ID, self::META_KEY_DATA, true );

		return is_array( $data ) ? $data : [];
	}

	public function to_entity(): array {
		$payload = $this->get_payload();
		$code = $payload['code'] ?? '';

		return [
			'id' => $this->get_entity_id(),
			'name' => $this->get_name(),
			'code' => is_string( $code ) ? $code : '',
			'fx_version' => (int) ( $payload['fx_version'] ?? Code_Effects_Data_Validator::MIN_FX_VERSION ),
			'params' => $payload['params'] ?? [],
			'scope' => $this->get_scope(),
			'document_id' => $this->get_document_id(),
			'hash' => md5( is_string( $code ) ? $code : '' ),
		];
	}

	public function update( string $name, array $payload ): bool {
		$result = wp_update_post( [
			'ID' => $this->post->ID,
			'post_title' => $name,
		] );

		if ( is_wp_error( $result ) ) {
			return false;
		}

		return false !== update_post_meta( $this->post->ID, self::META_KEY_DATA, $payload );
	}

	public static function create(
		string $entity_id,
		string $name,
		array $payload,
		int $post_parent = 0
	): ?self {
		$post_id = wp_insert_post( [
			'post_type' => Code_Effect_Post_Type::CPT,
			'post_title' => $name,
			'post_status' => 'publish',
			'post_parent' => $post_parent,
		] );

		if ( is_wp_error( $post_id ) || ! $post_id ) {
			return null;
		}

		update_post_meta( $post_id, self::META_KEY_ID, $entity_id );
		update_post_meta( $post_id, self::META_KEY_DATA, $payload );

		return self::from_post_id( (int) $post_id );
	}

	public function delete(): bool {
		return false !== wp_delete_post( $this->post->ID, true );
	}
}
