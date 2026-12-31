<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Template nodes take interactions as the plain items agents send (`elementor://interactions/schema`)
 * or as the stored `{ version, items }` envelope. Plain items leave here as envelopes; each insert
 * path gives every copy its own interaction ids.
 */
class Template_Interactions {
	const KEY = 'interactions';
	const ITEMS_KEY = 'items';
	const EXPERIMENT_INACTIVE_WARNING = 'code_effect_experiment_inactive';

	private Interactions_Applier $applier;

	/**
	 * Definitions are code from plugins or site widgets saved by users allowed to write code, so code effects
	 * are accepted here; the document save guard still decides what a page keeps.
	 */
	public static function make(): self {
		return new self( new Interactions_Applier( null, null, null, fn () => true ) );
	}

	public function __construct( Interactions_Applier $applier ) {
		$this->applier = $applier;
	}

	public function resolve( array $definition, Parse_Errors $errors ): array {
		$plain_items = [];
		$node_paths = [];
		$parts_by_path = [];

		$this->map_nodes( $definition, function ( array $node, string $path ) use ( &$plain_items, &$node_paths, &$parts_by_path ) {
			foreach ( $this->get_plain_items( $node ) ?? [] as $index => $item ) {
				$plain_items[ $this->item_path( $path, $index ) ] = $item;
				$node_paths[ $this->item_path( $path, $index ) ] = $path;
			}

			if ( is_string( $node[ Widget_Markers::PART_KEY ] ?? null ) ) {
				$parts_by_path[ $path ] = $node[ Widget_Markers::PART_KEY ];
			}

			return $node;
		} );

		$template_events = new Template_Events( $definition, $parts_by_path );
		$resolved = $this->resolve_items( $plain_items, array_map( [ $template_events, 'get_reaching' ], $node_paths ) );

		return $this->map_nodes( $definition, function ( array $node, string $path ) use ( $resolved, $errors ) {
			return $this->with_envelope( $node, $path, $resolved, $errors );
		} );
	}

	/**
	 * Each item is its own index entry, so a warning names the exact item, and one call sees every
	 * event the template fires.
	 *
	 * @param array<string, array>    $plain_items
	 * @param array<string, string[]> $declared_events Item path => the widget's own events that reach it.
	 *
	 * @return array{items: array<string, array>, skipped: array<string, true>}
	 */
	private function resolve_items( array $plain_items, array $declared_events ): array {
		$holders = array_fill_keys( array_keys( $plain_items ), [] );
		$index = [];

		foreach ( array_keys( $holders ) as $item_path ) {
			$index[ $item_path ] = &$holders[ $item_path ];
		}

		$result = $this->applier->with_declared_events( $declared_events )->apply(
			$index,
			array_map( fn ( $item ) => [ $item ], $plain_items )
		);

		$skipped = [];

		foreach ( $result['warnings']->all() as $warning ) {
			if ( self::EXPERIMENT_INACTIVE_WARNING === $warning['code'] ) {
				$skipped[ $warning['config_id'] ] = true;
			}
		}

		$items = [];

		foreach ( $holders as $item_path => $holder ) {
			$item = $holder[ self::KEY ][ self::ITEMS_KEY ][0] ?? null;

			if ( null !== $item ) {
				$items[ $item_path ] = $item;
			}
		}

		return [
			'items' => $items,
			'skipped' => $skipped,
		];
	}

	private function with_envelope( array $node, string $path, array $resolved, Parse_Errors $errors ): array {
		if ( ! array_key_exists( self::KEY, $node ) ) {
			return $node;
		}

		$plain_items = $this->get_plain_items( $node );

		if ( null === $plain_items ) {
			return $this->with_schema_version( $node );
		}

		$items = [];

		foreach ( array_keys( $plain_items ) as $index ) {
			$item_path = $this->item_path( $path, $index );

			if ( isset( $resolved['items'][ $item_path ] ) ) {
				$items[] = $resolved['items'][ $item_path ];
			} elseif ( ! isset( $resolved['skipped'][ $item_path ] ) ) {
				$errors->add( $item_path, Definition_Error_Codes::TEMPLATE_INTERACTIONS_INVALID );
			}
		}

		if ( empty( $items ) ) {
			unset( $node[ self::KEY ] );
			return $node;
		}

		$node[ self::KEY ] = [
			self::ITEMS_KEY => $items,
			'version' => $this->get_schema_version(),
		];

		return $node;
	}

	/**
	 * A page save writes the current schema version whatever it receives, and nothing branches on it,
	 * so a stored envelope takes the current version instead of being rejected for an old one.
	 */
	private function with_schema_version( array $node ): array {
		if ( is_array( $node[ self::KEY ] ) && array_key_exists( self::ITEMS_KEY, $node[ self::KEY ] ) ) {
			$node[ self::KEY ]['version'] = $this->get_schema_version();
		}

		return $node;
	}

	/**
	 * @return array|null The plain items, or null when the node holds an envelope (or nothing readable).
	 */
	private function get_plain_items( array $node ): ?array {
		$interactions = $node[ self::KEY ] ?? null;

		if ( ! is_array( $interactions ) || array_key_exists( self::ITEMS_KEY, $interactions ) || ! wp_is_numeric_array( $interactions ) ) {
			return null;
		}

		return $interactions;
	}

	private function item_path( string $node_path, $index ): string {
		return "{$node_path}." . self::KEY . ".{$index}";
	}

	private function get_schema_version(): int {
		return Interactions_Schema::get_interactions_schema()['version'];
	}

	/**
	 * @return array[] Every interaction item on a registered definition's template and repeater prototypes.
	 */
	public function collect_items( array $definition ): array {
		$items = [];

		$this->map_nodes( $definition, function ( array $node ) use ( &$items ) {
			$node_items = $node[ self::KEY ][ self::ITEMS_KEY ] ?? [];
			$items = array_merge( $items, is_array( $node_items ) ? $node_items : [] );

			return $node;
		} );

		return $items;
	}

	/**
	 * A page stores code effect code apart from its page data, so a definition read from a page names it by
	 * hash. Hashes mean nothing on another site, so a portable definition carries the code itself.
	 */
	public function inline_code( array $definition ): array {
		return $this->map_nodes(
			$definition,
			fn ( array $node ) => Code_Effect_Code_Refs::inline_in_elements( [ $node ] )[0]
		);
	}

	/**
	 * Repeater prototypes are item templates, so their nodes are mapped like the template's.
	 */
	private function map_nodes( array $definition, callable $map ): array {
		if ( is_array( $definition['template'] ?? null ) ) {
			$definition['template'] = $this->map_node( $definition['template'], Template_Rules::TEMPLATE_PATH, $map );
		}

		foreach ( Repeaters::get_entries( $definition ) as $index => $entry ) {
			if ( is_array( $entry[ Repeaters::PROTOTYPE_KEY ] ?? null ) ) {
				$definition['general'][ $index ][ Repeaters::PROTOTYPE_KEY ] = $this->map_node(
					$entry[ Repeaters::PROTOTYPE_KEY ],
					"general.{$index}." . Repeaters::PROTOTYPE_KEY,
					$map
				);
			}
		}

		return $definition;
	}

	private function map_node( array $node, string $path, callable $map ): array {
		$node = $map( $node, $path );

		if ( ! is_array( $node['elements'] ?? null ) ) {
			return $node;
		}

		foreach ( $node['elements'] as $index => $child ) {
			if ( is_array( $child ) ) {
				$node['elements'][ $index ] = $this->map_node( $child, "{$path}.elements.{$index}", $map );
			}
		}

		return $node;
	}
}
