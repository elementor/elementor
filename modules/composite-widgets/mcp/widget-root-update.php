<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Site\Site_Widgets_Access_Controller;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `widget: { presets?, settings? }` on `elementor/manage-elements` `action=update`: updates a placed
 * composite widget root's marker using the same choice appliers as `<e-widget>` insertion.
 */
class Widget_Root_Update {
	const KEYS = [
		Widget_Preset_Choice::PRESETS_KEY,
		Widget_Settings_Choice::SETTINGS_KEY,
	];

	const INSERT_ONLY_KEYS = [
		Widget_Instance_Expander::WIDGET_ID_KEY,
		Widget_Instance_Expander::ITEMS_KEY,
	];

	const PRO_DISCOVERY_ACTION = 'update';

	private ?Widgets_Definitions_Registry $registry;
	private ?Plain_Values_Resolver $plain_resolver;

	public function __construct( ?Widgets_Definitions_Registry $registry = null, ?Plain_Values_Resolver $plain_resolver = null ) {
		$this->registry = $registry;
		$this->plain_resolver = $plain_resolver;
	}

	/**
	 * @param array  $node       Target element node in the document tree (mutated in place on success).
	 * @param mixed  $input      The `widget` payload from the update operation.
	 * @param string $element_id
	 *
	 * @return \WP_Error|Warnings_Bag
	 */
	public function apply( array &$node, $input, string $element_id ) {
		if ( is_object( $input ) ) {
			$input = (array) $input;
		}

		if ( ! is_array( $input ) || empty( $input ) || ! is_string( array_key_first( $input ) ) ) {
			return $this->error( __( '"widget" must be an object with "presets" and/or "settings".', 'elementor' ) );
		}

		$definition = $this->resolve_definition( $node, $element_id );

		if ( is_wp_error( $definition ) ) {
			return $definition;
		}

		$warnings = Warnings_Bag::make();
		$this->warn_ignored_keys( $input, $element_id, $warnings );

		$updated = $node;
		$errors = [];

		Widget_Preset_Choice::apply( $updated, $element_id, $input, $definition, $errors, $warnings );
		Widget_Settings_Choice::apply( $updated, $element_id, $input, $definition, $errors, $warnings, $this->plain_resolver );

		if ( ! empty( $errors ) ) {
			return $this->error( implode( ' ', $errors ) );
		}

		$node = $updated;

		return $warnings;
	}

	/**
	 * @return array|\WP_Error
	 */
	private function resolve_definition( array $node, string $element_id ) {
		$marker = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( empty( $marker ) ) {
			if ( '' !== Widget_Markers::sanitize_part( $node[ Widget_Markers::PART_KEY ] ?? null ) ) {
				return $this->error( sprintf(
					/* translators: %s: element ID */
					__( 'Element "%s" is a part inside a widget, not the widget root. Send "widget" on the widget root element (the one with "widget" in elementor/get-page-structure).', 'elementor' ),
					$element_id
				) );
			}

			return $this->error( sprintf(
				/* translators: %s: element ID */
				__( 'Element "%s" is not a composite widget root, so "widget" cannot be updated on it.', 'elementor' ),
				$element_id
			) );
		}

		$widget_id = $marker['id'];
		$definition = $this->registry ? $this->registry->get( $widget_id ) : null;

		if ( ! $definition ) {
			if ( $this->registry && Widget_Definition::is_site_namespace( $widget_id ) && ! Site_Widgets_Access_Controller::can_display() ) {
				return Site_Widgets_Pro_Features_Discovery::for_manage( self::PRO_DISCOVERY_ACTION );
			}

			return $this->error( sprintf(
				/* translators: %s: widget ID */
				__( 'Widget "%s" is not registered, so its presets and settings cannot be updated.', 'elementor' ),
				$widget_id
			) );
		}

		return $definition;
	}

	private function warn_ignored_keys( array $input, string $element_id, Warnings_Bag $warnings ): void {
		foreach ( array_keys( $input ) as $key ) {
			if ( in_array( $key, self::KEYS, true ) ) {
				continue;
			}

			$warnings->add(
				Widget_Instance_Expander::KEY_IGNORED_WARNING,
				$this->ignored_key_message( (string) $key ),
				$element_id
			);
		}
	}

	private function ignored_key_message( string $key ): string {
		if ( Widget_Markers::VALUES_KEY === $key ) {
			return __( '"values" was ignored: send "presets" directly under "widget", e.g. { "presets": { "<preset id>": "<option id>" } }.', 'elementor' );
		}

		if ( Widget_Instance_Expander::WIDGET_ID_KEY === $key ) {
			return __( '"widget_id" was ignored: a placed widget\'s type cannot be changed. Insert a new widget with elementor/build-composition instead.', 'elementor' );
		}

		if ( Widget_Instance_Expander::ITEMS_KEY === $key ) {
			return __( '"items" was ignored: to change repeater items after insertion, duplicate or delete item roots with elementor/manage-elements.', 'elementor' );
		}

		/* translators: %s: ignored key */
		return sprintf( __( '"%s" was ignored: "widget" on update takes only "presets" and "settings".', 'elementor' ), $key );
	}

	private function error( string $message ): \WP_Error {
		return new \WP_Error(
			Widget_Instance_Expander::ERROR_CODE,
			$message,
			[ 'status' => \WP_Http::BAD_REQUEST ]
		);
	}
}
