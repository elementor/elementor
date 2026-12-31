<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `widget: { presets?, settings?, items? }` on `elementor/manage-elements` `action=update`: updates a placed
 * composite widget root using the same choices as `<e-widget>` insertion.
 */
class Widget_Root_Update {
	const KEYS = [
		Widget_Preset_Choice::PRESETS_KEY,
		Widget_Settings_Choice::SETTINGS_KEY,
		Widget_Items_Choice::ITEMS_KEY,
	];

	const INSERT_ONLY_KEYS = [
		Widget_Instance_Expander::WIDGET_ID_KEY,
	];

	const ADDED_ITEMS_KEY = 'added_items';

	/**
	 * @param array                             $node           Target element node in the document tree (mutated on success).
	 * @param array                             $input          The `widget` payload from the update operation.
	 * @param string                            $element_id
	 * @param Widgets_Definitions_Registry|null $registry
	 * @param Plain_Values_Resolver|null        $plain_resolver
	 *
	 * @return array{ error: ?\WP_Error, warnings: Warnings_Bag, result?: array } `result` is what the agent needs to go on, e.g. the ids of added items.
	 */
	public static function apply(
		array &$node,
		array $input,
		string $element_id,
		?Widgets_Definitions_Registry $registry,
		?Plain_Values_Resolver $plain_resolver = null
	): array {
		$warnings = Warnings_Bag::make();

		if ( empty( $input ) ) {
			return [
				'error' => self::error( __( '"widget" must be an object with "presets", "settings" and/or "items".', 'elementor' ) ),
				'warnings' => $warnings,
			];
		}

		$definition = self::resolve_definition( $node, $element_id, $registry );

		if ( is_wp_error( $definition ) ) {
			return [
				'error' => $definition,
				'warnings' => $warnings,
			];
		}

		self::warn_ignored_keys( $input, $element_id, $warnings );

		$updated = $node;
		$errors = [];

		Widget_Preset_Choice::apply( $updated, $element_id, $input, $definition, $errors, $warnings );
		Widget_Settings_Choice::apply( $updated, $element_id, $input, $definition, $errors, $warnings, $plain_resolver );
		$added_items = Widget_Items_Choice::add_missing( $updated, $element_id, $input, $definition, $errors );

		if ( ! empty( $errors ) ) {
			return [
				'error' => self::error( implode( ' ', $errors ) ),
				'warnings' => $warnings,
			];
		}

		$node = $updated;

		return [
			'error' => null,
			'warnings' => $warnings,
			'result' => empty( $added_items ) ? [] : [ self::ADDED_ITEMS_KEY => $added_items ],
		];
	}

	/**
	 * @return array|\WP_Error
	 */
	private static function resolve_definition( array $node, string $element_id, ?Widgets_Definitions_Registry $registry ) {
		$marker = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( empty( $marker ) ) {
			return self::error( sprintf(
				/* translators: %s: element ID */
				__( 'Element "%s" is not a composite widget root; send "widget" on the root element (the one with "widget" in elementor/get-page-structure).', 'elementor' ),
				$element_id
			) );
		}

		$definition = $registry ? $registry->get( $marker['id'] ) : null;

		if ( ! $definition ) {
			return self::error( sprintf(
				/* translators: %s: widget ID */
				__( 'Widget "%s" is not registered, so it cannot be updated.', 'elementor' ),
				$marker['id']
			) );
		}

		return $definition;
	}

	private static function warn_ignored_keys( array $input, string $element_id, Warnings_Bag $warnings ): void {
		foreach ( array_keys( $input ) as $key ) {
			if ( in_array( $key, self::KEYS, true ) ) {
				continue;
			}

			$warnings->add(
				Widget_Instance_Expander::KEY_IGNORED_WARNING,
				/* translators: %s: ignored key */
				sprintf( __( '"%s" was ignored: "widget" takes only "presets", "settings" and "items".', 'elementor' ), (string) $key ),
				$element_id
			);
		}
	}

	private static function error( string $message ): \WP_Error {
		return new \WP_Error(
			Widget_Instance_Expander::ERROR_CODE,
			$message,
			[ 'status' => \WP_Http::BAD_REQUEST ]
		);
	}
}
