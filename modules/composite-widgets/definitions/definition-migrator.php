<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Definitions never pass through `elementor/document/load/data`, so their atom data is migrated here
 * before validation. Copies already on pages are never rewritten when a definition changes.
 */
class Definition_Migrator {
	private Migrations_Orchestrator $orchestrator;

	public function __construct( Migrations_Orchestrator $orchestrator ) {
		$this->orchestrator = $orchestrator;
	}

	public function migrate( array &$definition ): void {
		if ( is_array( $definition['template'] ?? null ) ) {
			$this->orchestrator->migrate_data( $definition['template'] );
		}

		if ( is_array( $definition['style']['defaults'] ?? null ) ) {
			$this->migrate_part_styles( $definition['style']['defaults'] );
		}

		if ( ! is_array( $definition['style']['appearance'] ?? null ) ) {
			return;
		}

		foreach ( $definition['style']['appearance'] as &$preset ) {
			if ( ! is_array( $preset['options'] ?? null ) ) {
				continue;
			}

			foreach ( $preset['options'] as &$option ) {
				if ( is_array( $option['styles'] ?? null ) ) {
					$this->migrate_part_styles( $option['styles'] );
				}
			}
		}
	}

	/**
	 * Each part style is `{ variants: [ { props } ] }`, the path the schema resolver finds style prop types under.
	 */
	private function migrate_part_styles( array &$part_styles ): void {
		foreach ( $part_styles as &$style ) {
			if ( is_array( $style ) ) {
				$this->orchestrator->migrate_data( $style );
			}
		}
	}
}
