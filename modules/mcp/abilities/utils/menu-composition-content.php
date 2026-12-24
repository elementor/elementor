<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Element_Types;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Xml_Parser;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Gives a Menu built through MCP the label tag a Menu created in the editor starts with (inline `span`) and
 * reports empty items and configuration keys that match no configuration-id. Content the model set explicitly
 * is never overwritten.
 */
class Menu_Composition_Content {

	const CODE_ITEM_EMPTY = 'menu_item_empty';
	const CODE_CONFIGURATION_ID_NOT_FOUND = 'configuration_id_not_found';

	const DEFAULT_LABEL_TAG = 'span';

	private Xml_Parser $xml_parser;

	public function __construct( Xml_Parser $xml_parser ) {
		$this->xml_parser = $xml_parser;
	}

	/**
	 * @param array[]      $subtrees Compiled subtrees, mutated in place.
	 * @param \DOMDocument $dom      Source DOM, kept aligned with the subtrees so ids line up after saving.
	 * @param Warnings_Bag $warnings Receives the warnings.
	 */
	public function hydrate( array &$subtrees, \DOMDocument $dom, Warnings_Bag $warnings ): void {
		$root = $this->xml_parser->get_root( $dom );

		if ( ! $root ) {
			return;
		}

		$dom_nodes = $this->xml_parser->get_child_elements( $root );

		foreach ( $subtrees as $index => &$subtree ) {
			if ( isset( $dom_nodes[ $index ] ) ) {
				$this->hydrate_node( $subtree, $dom_nodes[ $index ], null, $warnings );
			}
		}
		unset( $subtree );
	}

	/**
	 * Warns for every key of a configuration map that matches no configuration-id.
	 *
	 * @param array<string, array> $config_id_index
	 * @param array<string, mixed> $maps            Input maps keyed by their name.
	 */
	public static function warn_unmatched_keys( array $config_id_index, array $maps, Warnings_Bag $warnings ): void {
		foreach ( $maps as $map_name => $map ) {
			foreach ( array_keys( $map ) as $key ) {
				if ( isset( $config_id_index[ $key ] ) || self::is_widget_part_key( $config_id_index, (string) $key ) ) {
					continue;
				}

				$warnings->add(
					self::CODE_CONFIGURATION_ID_NOT_FOUND,
					sprintf(
						'%1$s key "%2$s" matches no configuration-id in xml_structure and was ignored. Use the exact configuration-id (case-sensitive) of an element in this call.',
						$map_name,
						$key
					),
					(string) $key
				);
			}
		}
	}

	private static function is_widget_part_key( array $config_id_index, string $key ): bool {
		$separator = strpos( $key, '.' );

		return false !== $separator && isset( $config_id_index[ substr( $key, 0, $separator ) ] );
	}

	private function hydrate_node( array &$node, \DOMElement $dom_node, ?string $parent_type, Warnings_Bag $warnings ): void {
		$type = $node['widgetType'] ?? $node['elType'] ?? '';

		if ( Menu_Element_Types::ITEM === $type && empty( $node['elements'] ) ) {
			$warnings->add(
				self::CODE_ITEM_EMPTY,
				'e-menu-item is empty. Put the label inside it, for example an e-paragraph, and set its text through element_config.',
				$this->xml_parser->get_configuration_id( $dom_node )
			);
		}

		if ( 'e-paragraph' === $type && Menu_Element_Types::ITEM === $parent_type && empty( $node['settings']['tag'] ) ) {
			$node['settings']['tag'] = String_Prop_Type::generate( self::DEFAULT_LABEL_TAG );
		}

		$dom_children = $this->xml_parser->get_child_elements( $dom_node );

		foreach ( $node['elements'] as $index => &$child ) {
			if ( isset( $dom_children[ $index ] ) ) {
				$this->hydrate_node( $child, $dom_children[ $index ], $type, $warnings );
			}
		}
		unset( $child );
	}
}
