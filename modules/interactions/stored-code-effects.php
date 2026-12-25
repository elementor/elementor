<?php

namespace Elementor\Modules\Interactions;

use Elementor\Core\Base\Document;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Stored_Code_Effects {
	/**
	 * @return array<string, array> Stored code effect interaction items, keyed by interaction id.
	 */
	public static function collect( Document $document ): array {
		$main_document = Plugin::$instance->documents->get( $document->get_main_id() );

		$sources = [ self::read_stored_elements( $document ) ];

		if ( $main_document instanceof Document ) {
			$sources[] = self::read_stored_elements( $main_document );

			$autosave = $main_document->get_newer_autosave();

			if ( $autosave instanceof Document ) {
				$sources[] = self::read_stored_elements( $autosave );
			}
		}

		$items = [];

		foreach ( $sources as $elements ) {
			$items = array_merge( $items, self::collect_from_elements( $elements ) );
		}

		return $items;
	}

	public static function get_code_effect( array $stored_item ): array {
		return $stored_item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? [];
	}

	private static function read_stored_elements( Document $document ): array {
		return $document->get_json_meta( Document::ELEMENTOR_DATA_META_KEY );
	}

	public static function collect_from_elements( $elements ): array {
		if ( ! is_array( $elements ) ) {
			return [];
		}

		$items = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$items = array_merge(
				$items,
				self::collect_from_interactions( $element['interactions'] ?? null ),
				self::collect_from_elements( $element['elements'] ?? null )
			);
		}

		return $items;
	}

	private static function collect_from_interactions( $interactions ): array {
		$items = [];

		foreach ( Interactions_Decoder::get_items( $interactions ) as $item ) {
			$id = $item['value']['interaction_id']['value'] ?? null;
			$animation_value = $item['value']['animation']['value'] ?? null;

			if ( is_string( $id ) && is_array( $animation_value ) && Code_Effect_Value::is_effect( $animation_value ) ) {
				$items[ $id ] = $item;
			}
		}

		return $items;
	}
}
