<?php

namespace Elementor\Modules\Components;

use Elementor\Core\Utils\Collection;
use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use Elementor\Modules\Components\Documents\Component as Component_Document;
use Elementor\Modules\Components\PropTypes\Component_Instance_Prop_Type;
use Elementor\Plugin;
use Elementor\Core\Base\Document;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Components_Repository {

	public static function make(): Components_Repository {
		return new self();
	}

	public function all(): Collection {
		// Components count is limited to 100, if we increase this number, we need to iterate the posts in batches.
		$posts = get_posts( [
			'post_type' => Component_Document::TYPE,
			'post_status' => 'any',
			'posts_per_page' => Components_REST_API::MAX_COMPONENTS,
		] );

		$components = [];
		$elements_by_id = [];

		foreach ( $posts as $post ) {
			$component = $this->get( $post->ID );

			if ( ! $component ) {
				continue;
			}

			$id = $component->get_main_id();
			$elements = $component->get_elements_data();
			$elements_by_id[ $id ] = $elements;

			$components[] = [
				'id' => $id,
				'title' => $component->get_post()->post_title,
				'uid' => $component->get_component_uid(),
				'is_archived' => $component->get_is_archived(),
				'styles' => $this->extract_styles( $elements ),
			];
		}

		$resolver = static function ( array $node ) use ( $elements_by_id ): ?array {
			if ( ! Component_Instance_Prop_Type::is_instance_element( $node ) ) {
				return null;
			}

			$component_id = Component_Instance_Prop_Type::extract_component_id( $node['settings'] ?? [] );

			if ( empty( $component_id ) ) {
				return null;
			}

			$component_id = (int) $component_id;

			if ( ! isset( $elements_by_id[ $component_id ] ) ) {
				return null;
			}

			return [
				'id' => $component_id,
				'elements' => $elements_by_id[ $component_id ],
			];
		};

		$memo = [];

		foreach ( $components as &$item ) {
			$id = $item['id'];
			$flags = Nesting_Guard::inspect_elements( $elements_by_id[ $id ], $resolver, [], [ $id ], $memo );

			$item['has_menu'] = $flags['has_menu'];
			$item['has_menu_outside_submenus'] = $flags['has_menu_outside_submenus'];
			$item['has_link'] = $flags['has_link'];
		}
		unset( $item );

		return Collection::make( $components );
	}

	public function get( $id, bool $include_autosave = true ) {
		$doc = $include_autosave
			? Plugin::$instance->documents->get_doc_or_auto_save( $id, get_current_user_id() )
			: Plugin::$instance->documents->get( $id );

		if ( ! $doc instanceof Component_Document ) {
			return null;
		}

		return $doc;
	}

	public function create( string $title, array $content, string $status, string $uid, array $settings = [] ) {
		$document = Plugin::$instance->documents->create(
			Component_Document::get_type(),
			[
				'post_title' => $title,
				'post_status' => $status,
			],
			[
				Component_Document::COMPONENT_UID_META_KEY => $uid,
			]
		);

		try {
			$saved = $document->save( [
				'elements' => $content,
				'settings' => $settings,
			] );
		} catch ( \Exception $e ) {
			$document->force_delete();
			throw $e;
		}

		if ( ! $saved ) {
			$document->force_delete();
			throw new \Exception( 'Failed to create component' );
		}

		return $document->get_main_id();
	}

	public function uid_exists( string $uid, int $exclude_id = 0 ): bool {
		if ( '' === $uid ) {
			return false;
		}

		$ids = get_posts( [
			'post_type' => Component_Document::TYPE,
			'post_status' => 'any',
			'posts_per_page' => 1,
			'fields' => 'ids',
			'post__not_in' => $exclude_id ? [ $exclude_id ] : [],
			'meta_query' => [
				[
					'key' => Component_Document::COMPONENT_UID_META_KEY,
					'value' => $uid,
				],
			],
		] );

		return ! empty( $ids );
	}

	public function get_active_titles( int $exclude_id = 0 ): array {
		$posts = get_posts( [
			'post_type' => Component_Document::TYPE,
			'post_status' => 'any',
			'posts_per_page' => -1,
			'post__not_in' => $exclude_id ? [ $exclude_id ] : [],
		] );

		$active = array_filter( $posts, fn( $post ) => ! $this->is_archived( $post->ID ) );

		return array_map( fn( $post ) => mb_strtolower( $post->post_title ), array_values( $active ) );
	}

	public function count_active( int $exclude_id = 0 ): int {
		$ids = get_posts( [
			'post_type' => Component_Document::TYPE,
			'post_status' => 'any',
			'posts_per_page' => -1,
			'fields' => 'ids',
			'post__not_in' => $exclude_id ? [ $exclude_id ] : [],
		] );

		return count( array_filter( $ids, fn( $id ) => ! $this->is_archived( $id ) ) );
	}

	/**
	 * Same shape as `generateUniqueId( 'component' )` in the editor.
	 */
	public function generate_uid(): string {
		do {
			$uid = 'component-' . (int) floor( microtime( true ) * 1000 ) . '-' . substr( base_convert( (string) wp_rand(), 10, 36 ) . '0000000', 0, 7 );
		} while ( $this->uid_exists( $uid ) );

		return $uid;
	}

	private function is_archived( int $post_id ): bool {
		$archived_meta = json_decode( (string) get_post_meta( $post_id, Component_Document::ARCHIVED_META_KEY, true ), true );

		return ! empty( $archived_meta['is_archived'] );
	}

	private function extract_styles( array $elements, array $styles = [] ) {
		foreach ( $elements as $element ) {
			if ( isset( $element['styles'] ) ) {
				$styles = array_merge( $styles, $element['styles'] );
			}

			if ( isset( $element['elements'] ) ) {
				$styles = $this->extract_styles( $element['elements'], $styles );
			}
		}

		return $styles;
	}

	public function archive( array $ids, string $status ) {
		$failed_ids = [];
		$success_ids = [];

		foreach ( $ids as $id ) {
			try {
				$component = $this->get_for_edit( $id, $status );

				if ( ! $component ) {
					$failed_ids[] = $id;
					continue;
				}

				$component->archive();
				$success_ids[] = $id;
			} catch ( \Exception $e ) {
				$failed_ids[] = $id;
			}
		}

		return [
			'failedIds' => $failed_ids,
			'successIds' => $success_ids,
		];
	}

	public function update_title( int $component_id, string $title, string $status ): bool {
		$component = $this->get_for_edit( $component_id, $status );

		if ( ! $component ) {
			return false;
		}

		return $component->update_title( $title );
	}

	/**
	 * Get the component for edit.
	 *
	 * @param int    $component_id The component ID.
	 * @param string $target_status The target status, means the status the component should be saved as.
	 * @return ?Component_Document The component document for edit.
	 *
	 * If target status is an autosave / draft:
	 * - If the component main document is autosave / draft, it will return the main document.
	 * - If the component main document is published, it will create a new autosave document and return it.

	 * If target status is publish:
	 * - Will return the main document. If it's an autosave, it will be published later by the publish_component method.
	 */
	public function get_for_edit( int $component_id, string $target_status ): ?Component_Document {
		$component = $this->get( $component_id );

		if ( ! $component ) {
			return null;
		}

		$autosave_statuses = [ Document::STATUS_AUTOSAVE, Document::STATUS_DRAFT ];
		$autosave_exists = $component->is_autosave();
		$should_create_autosave = in_array( $target_status, $autosave_statuses, true ) && ! $autosave_exists;

		if ( ! $should_create_autosave ) {
			return $component;
		}

		// Create a new autosave document, based on the published version.
		return $component->get_autosave( 0, true );
	}

	public function publish_component( Component_Document $component ): bool {
		try {
			$main_id = $component->get_main_id();
			$main_component = $this->get( $main_id, false );

			$autosave = $main_component->get_newer_autosave();

			if ( $autosave ) {
				$success = $this->copy_autosave_data_to_main_component_document_and_publish( $autosave, $main_component, $main_id );
			} else {
				$success = $main_component->update_status( Document::STATUS_PUBLISH );
			}

			if ( ! $success ) {
				throw new \Exception( 'Failed to publish component' );
			}
		} catch ( \Exception $e ) {
			return false;
		}

		return true;
	}

	private function copy_autosave_data_to_main_component_document_and_publish( Component_Document $autosave, Component_Document $main_component_document, int $main_id ): bool {
		$autosave_id = $autosave->get_post()->ID;

		// Copy component custom meta keys from the autosave to the main component.
		Plugin::$instance->db->copy_elementor_meta( $autosave_id, $main_id, Component_Document::COMPONENT_CUSTOM_META_KEYS );

		$autosave_elements = $autosave->get_elements_data();
		$autosave_title = $autosave->get_post()->post_title;

		return $main_component_document->save( [
			'elements' => $autosave_elements,
			'settings' => [
				'post_status' => Document::STATUS_PUBLISH,
				'post_title' => $autosave_title,
			],
		] );
	}
}
