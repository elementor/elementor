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

		$definition = Definition_Part_Styles::map( $definition, fn ( $part_style ) => $this->migrate_part_style( $part_style ) );
	}

	/**
	 * Each part style is `{ variants: [ { props } ] }`, the path the schema resolver finds style prop types under.
	 *
	 * @return mixed
	 */
	private function migrate_part_style( $part_style ) {
		if ( is_array( $part_style ) ) {
			$this->orchestrator->migrate_data( $part_style );
		}

		return $part_style;
	}
}
