<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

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
