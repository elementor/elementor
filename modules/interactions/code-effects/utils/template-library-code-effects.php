<?php

namespace Elementor\Modules\Interactions\Code_Effects\Utils;

use Elementor\Modules\Interactions\Code_Effects\Code_Effects_Repository;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Template_Library_Code_Effects {
	private static ?array $pending_local_import = null;
	public static function add_snapshot( array $snapshots, $content, $template_id, array $export_data ): array {
		if ( ! is_array( $content ) || ! empty( $snapshots['code_effects'] ) ) {
			return $snapshots;
		}

		$ref_ids = Code_Effects_Element_Transformer::collect_ref_ids_from_elements( $content );

		if ( empty( $ref_ids ) ) {
			return $snapshots;
		}

		$repository = Code_Effects_Repository::make();
		$items = [];

		foreach ( $ref_ids as $ref_id ) {
			$entity = $repository->get( $ref_id );

			if ( $entity && Code_Effects_Repository::SCOPE_LOCAL === ( $entity['scope'] ?? '' ) ) {
				$items[] = $entity;
			}
		}

		if ( ! empty( $items ) ) {
			$snapshots['code_effects'] = [ 'items' => $items ];
		}

		return $snapshots;
	}

	public static function extract_snapshot( array $snapshots, array $decoded_data, array $data ): array {
		$snapshot = $decoded_data['code_effects'] ?? null;

		if ( ! empty( $snapshot ) && is_array( $snapshot ) ) {
			$snapshots['code_effects'] = $snapshot;
		}

		return $snapshots;
	}

	public static function process_import( array $result, string $import_mode, array $data ): array {
		$snapshot = $data['code_effects'] ?? null;

		if ( empty( $snapshot['items'] ) || ! is_array( $snapshot['items'] ) ) {
			return $result;
		}

		$local_items = array_map( function ( array $item ) {
			$item['scope'] = Code_Effects_Repository::SCOPE_LOCAL;

			return $item;
		}, $snapshot['items'] );

		$target_document_id = (int) ( $data['editor_post_id'] ?? 0 );

		if ( $target_document_id > 0 ) {
			$id_map = Code_Effects_Repository::make()->import_entities( $local_items, $target_document_id );
			$result['content'] = Code_Effects_Element_Transformer::remap_ref_ids_in_elements( $result['content'], $id_map );

			return $result;
		}

		self::$pending_local_import = [
			'items' => $local_items,
			'content' => $result['content'],
		];

		return $result;
	}

	public static function after_save_template( $template_id, array $template_data ): void {
		if ( null === self::$pending_local_import ) {
			return;
		}

		$document_id = (int) $template_id;

		if ( $document_id <= 0 ) {
			self::$pending_local_import = null;

			return;
		}

		$id_map = Code_Effects_Repository::make()->import_entities( self::$pending_local_import['items'], $document_id );
		$content = Code_Effects_Element_Transformer::remap_ref_ids_in_elements( self::$pending_local_import['content'], $id_map );
		$document = Plugin::$instance->documents->get( $document_id );

		if ( $document ) {
			$document->save( [
				'elements' => $content,
			] );
		}

		self::$pending_local_import = null;
	}

	public static function clear_pending_import_for_tests(): void {
		self::$pending_local_import = null;
	}
}
