<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Element_Types;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Fills and checks the content of a composed Menu, which the locked shells alone leave bare.
 */
class Menu_Composition_Content {

	const CODE_ITEM_EMPTY = 'menu_item_empty';
	const CODE_TOGGLE_STATE_EMPTY = 'menu_toggle_state_empty';

	const PARAGRAPH = 'e-paragraph';
	const INLINE_LABEL_TAG = 'span';

	const TOGGLE_STATES = [ Menu_Element_Types::TOGGLE_CLOSED, Menu_Element_Types::TOGGLE_OPEN ];

	/**
	 * Gives each toggle state the XML left empty its default e-svg icon.
	 *
	 * @param array[]              $subtrees       Built subtrees, seeded in place.
	 * @param array<string, array> $widget_configs Resolved type configs indexed by tag.
	 *
	 * @return string[] Layer names of the seeded toggle states.
	 */
	public static function seed_empty_toggle_states( array &$subtrees, array $widget_configs ): array {
		$seeded = [];

		foreach ( $subtrees as &$subtree ) {
			self::seed_node( $subtree, $widget_configs, $seeded );
		}
		unset( $subtree );

		return $seeded;
	}

	/**
	 * Renders menu labels inline, as the editor's default menu does, unless the model chose a tag.
	 *
	 * @param array[] $subtrees Built subtrees, updated in place.
	 */
	public static function default_label_tags( array &$subtrees ): void {
		foreach ( $subtrees as &$subtree ) {
			self::default_label_tags_in( $subtree );
		}
		unset( $subtree );
	}

	public static function report( array $subtrees, array $seeded_toggle_states, Warnings_Bag $warnings ): void {
		foreach ( $seeded_toggle_states as $name ) {
			$warnings->add(
				self::CODE_TOGGLE_STATE_EMPTY,
				sprintf(
					/* translators: %s: Toggle state configuration-id. */
					__( 'Toggle state "%s" had no children, so it got the default icon. To choose the icon, nest an <e-svg> inside it and set its svg prop from elementor/find-icons.', 'elementor' ),
					$name
				),
				'' !== $name ? $name : null
			);
		}

		foreach ( self::find_empty_items( $subtrees ) as $name ) {
			$warnings->add(
				self::CODE_ITEM_EMPTY,
				sprintf(
					/* translators: %s: Menu item configuration-id. */
					__( 'Menu item "%s" has no label, so it renders empty. Nest an <e-heading> or <e-paragraph> inside the <e-menu-item>, set its text in element_config, and set the link prop on the <e-menu-item>.', 'elementor' ),
					$name
				),
				'' !== $name ? $name : null
			);
		}
	}

	private static function seed_node( array &$node, array $widget_configs, array &$seeded ): void {
		if ( self::is_empty_toggle_state( $node ) ) {
			$node['elements'] = $widget_configs[ $node['elType'] ]['default_children'] ?? [];
			$seeded[] = self::name_of( $node );
			return;
		}

		foreach ( $node['elements'] ?? [] as $i => $child ) {
			self::seed_node( $node['elements'][ $i ], $widget_configs, $seeded );
		}
	}

	private static function default_label_tags_in( array &$node ): void {
		$is_menu_item = Menu_Element_Types::ITEM === ( $node['elType'] ?? '' );

		foreach ( $node['elements'] ?? [] as $i => $child ) {
			if ( $is_menu_item && self::is_untagged_paragraph( $child ) ) {
				$node['elements'][ $i ]['settings']['tag'] = String_Prop_Type::generate( self::INLINE_LABEL_TAG );
			}

			self::default_label_tags_in( $node['elements'][ $i ] );
		}
	}

	private static function is_untagged_paragraph( array $node ): bool {
		return self::PARAGRAPH === ( $node['widgetType'] ?? '' ) && ! isset( $node['settings']['tag'] );
	}

	private static function find_empty_items( array $nodes ): array {
		$names = [];

		foreach ( $nodes as $node ) {
			if ( self::is_empty_menu_item( $node ) ) {
				$names[] = self::name_of( $node );
			}

			$names = array_merge( $names, self::find_empty_items( $node['elements'] ?? [] ) );
		}

		return $names;
	}

	private static function is_empty_toggle_state( array $node ): bool {
		return in_array( $node['elType'] ?? '', self::TOGGLE_STATES, true ) && empty( $node['elements'] );
	}

	private static function is_empty_menu_item( array $node ): bool {
		return Menu_Element_Types::ITEM === ( $node['elType'] ?? '' ) && empty( $node['elements'] );
	}

	private static function name_of( array $node ): string {
		return (string) ( Editor_Settings::read( $node )[ Editor_Settings::NAME ] ?? '' );
	}
}
