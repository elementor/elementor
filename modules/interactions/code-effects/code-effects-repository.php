<?php

namespace Elementor\Modules\Interactions\Code_Effects;

use Elementor\Modules\AtomicWidgets\Utils\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effects_Repository {
	const SCOPE_GLOBAL = 'global';
	const SCOPE_LOCAL = 'local';

	public static function make(): self {
		return new self();
	}

	public function get( string $id ): ?array {
		$post = Code_Effect_Post::find_by_entity_id( $id );

		return $post ? $post->to_entity() : null;
	}

	public function all( ?int $document_id = null ): array {
		$entities = [];

		foreach ( $this->query_posts( 0 ) as $post ) {
			$entities[] = $post->to_entity();
		}

		if ( null !== $document_id && $document_id > 0 ) {
			foreach ( $this->query_posts( $document_id ) as $post ) {
				$entities[] = $post->to_entity();
			}
		}

		return $entities;
	}

	public function create( array $data, ?int $document_id = null ): array {
		$name = (string) ( $data['name'] ?? '' );
		$scope = $data['scope'] ?? self::SCOPE_GLOBAL;
		$payload = Code_Effects_Data_Validator::normalize_payload( $data );

		if ( ! Code_Effects_Data_Validator::validate_name( $name ) || ! Code_Effects_Data_Validator::validate_payload( $payload ) ) {
			throw new \InvalidArgumentException( 'invalid_code_effect' );
		}

		$post_parent = 0;

		if ( self::SCOPE_LOCAL === $scope ) {
			$resolved_document_id = $document_id ?? (int) ( $data['document_id'] ?? 0 );

			if ( $resolved_document_id <= 0 ) {
				throw new \InvalidArgumentException( 'invalid_document_id' );
			}

			$post_parent = $resolved_document_id;
		}

		$entity_id = Utils::generate_id( 'ce-', $this->existing_ids() );
		$post = Code_Effect_Post::create( $entity_id, $name, $payload, $post_parent );

		if ( ! $post ) {
			throw new \RuntimeException( 'persist_failed' );
		}

		$entity = $post->to_entity();

		do_action( 'elementor/code_effects/saved', $entity );

		return $entity;
	}

	public function update( string $id, array $data ): array {
		$post = Code_Effect_Post::find_by_entity_id( $id );

		if ( ! $post ) {
			throw new \InvalidArgumentException( 'not_found' );
		}

		$name = array_key_exists( 'name', $data ) ? (string) $data['name'] : $post->get_name();
		$current = $post->get_payload();
		$payload = Code_Effects_Data_Validator::normalize_payload( array_merge( $current, $data ) );

		if ( ! Code_Effects_Data_Validator::validate_name( $name ) || ! Code_Effects_Data_Validator::validate_payload( $payload ) ) {
			throw new \InvalidArgumentException( 'invalid_code_effect' );
		}

		if ( ! $post->update( $name, $payload ) ) {
			throw new \RuntimeException( 'persist_failed' );
		}

		clean_post_cache( $post->get_post_id() );

		$entity = Code_Effect_Post::from_post_id( $post->get_post_id() )->to_entity();

		do_action( 'elementor/code_effects/saved', $entity );

		return $entity;
	}

	public function delete( string $id ): bool {
		$post = Code_Effect_Post::find_by_entity_id( $id );

		if ( ! $post ) {
			return false;
		}

		if ( ! $post->delete() ) {
			return false;
		}

		do_action( 'elementor/code_effects/deleted', $id );

		return true;
	}

	public function import_entities( array $entities, int $document_id = 0 ): array {
		$id_map = [];

		foreach ( $entities as $entity ) {
			if ( ! is_array( $entity ) ) {
				continue;
			}

			$old_id = $entity['id'] ?? '';

			if ( ! is_string( $old_id ) || '' === $old_id ) {
				continue;
			}

			$scope = $entity['scope'] ?? ( $document_id > 0 ? self::SCOPE_LOCAL : self::SCOPE_GLOBAL );
			$target_document_id = self::SCOPE_LOCAL === $scope ? $document_id : null;

			$created = $this->create(
				[
					'name' => $entity['name'] ?? $old_id,
					'code' => $entity['code'] ?? '',
					'fx_version' => $entity['fx_version'] ?? Code_Effects_Data_Validator::MIN_FX_VERSION,
					'params' => $entity['params'] ?? [],
					'scope' => $scope,
				],
				$target_document_id
			);

			$id_map[ $old_id ] = $created['id'];
		}

		return apply_filters( 'elementor/code_effects/import/id_map', $id_map, $entities, $document_id );
	}

	private function query_posts( int $post_parent ): array {
		$post_ids = get_posts( [
			'post_type' => Code_Effect_Post_Type::CPT,
			'post_status' => 'publish',
			'post_parent' => $post_parent,
			'posts_per_page' => -1,
			'fields' => 'ids',
			'orderby' => 'title',
			'order' => 'ASC',
		] );

		$posts = [];

		foreach ( $post_ids as $post_id ) {
			$post = Code_Effect_Post::from_post_id( (int) $post_id );

			if ( $post ) {
				$posts[] = $post;
			}
		}

		return $posts;
	}

	private function existing_ids(): array {
		$ids = get_posts( [
			'post_type' => Code_Effect_Post_Type::CPT,
			'post_status' => 'publish',
			'posts_per_page' => -1,
			'fields' => 'ids',
		] );

		$entity_ids = [];

		foreach ( $ids as $post_id ) {
			$post = Code_Effect_Post::from_post_id( (int) $post_id );

			if ( $post ) {
				$entity_ids[] = $post->get_entity_id();
			}
		}

		return $entity_ids;
	}
}
