<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Which of a definition's events reach each of its template nodes, by the nodes' paths: a node's ancestors are the
 * prefixes of its path. Runs before the definition is validated, so malformed events are skipped.
 */
class Template_Events {
	const PROTOTYPE_CHILD_PATH = '.elements.prototype';

	private array $definition;

	/** @var array<string, string> */
	private array $parts_by_path;

	/**
	 * @param array                 $definition
	 * @param array<string, string> $parts_by_path Node path => part name.
	 */
	public function __construct( array $definition, array $parts_by_path ) {
		$this->definition = $definition;
		$this->parts_by_path = $parts_by_path;
	}

	/**
	 * @return string[]
	 */
	public function get_reaching( string $node_path ): array {
		$events = is_array( $this->definition[ Widget_Definition::EVENTS_KEY ] ?? null ) ? $this->definition[ Widget_Definition::EVENTS_KEY ] : [];
		$reaching = array_filter( $events, fn ( $event ) => is_array( $event ) && $this->reaches( $event, $node_path ) );

		return array_filter( array_column( $reaching, Widget_Definition::EVENT_NAME_KEY ), 'is_string' );
	}

	private function reaches( array $event, string $node_path ): bool {
		$path = $this->get_tree_path( $node_path );

		foreach ( array_keys( $this->parts_by_path, $event[ Widget_Definition::EVENT_PART_KEY ] ?? null, true ) as $emitter_path ) {
			$emitter_tree_path = $this->get_tree_path( $emitter_path );

			if ( $this->contains( $emitter_tree_path, $path ) || $this->contains( $path, $emitter_tree_path ) ) {
				return true;
			}
		}

		return false;
	}

	private function contains( string $ancestor_path, string $path ): bool {
		return $path === $ancestor_path || 0 === strpos( $path, $ancestor_path . '.' );
	}

	/**
	 * Prototypes live in `general`, but their copies are inserted in the repeater's container.
	 */
	private function get_tree_path( string $node_path ): string {
		if ( 0 === strpos( $node_path, Template_Rules::TEMPLATE_PATH ) ) {
			return $node_path;
		}

		foreach ( Repeaters::get_entries( $this->definition ) as $index => $entry ) {
			$prototype_path = "general.{$index}." . Repeaters::PROTOTYPE_KEY;
			$container_path = array_search( $entry[ Repeaters::CONTAINER_KEY ], $this->parts_by_path, true );

			if ( $this->contains( $prototype_path, $node_path ) && false !== $container_path ) {
				return $container_path . self::PROTOTYPE_CHILD_PATH . substr( $node_path, strlen( $prototype_path ) );
			}
		}

		return $node_path;
	}
}
