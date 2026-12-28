<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * What happened to each legacy element, so the editor can say "converted 47 of 50 elements" and list the rest.
 */
class Conversion_Report {
	const CONVERTED = 'converted';
	const PARTIAL = 'partial';
	const KEPT_LEGACY = 'kept_legacy';

	/**
	 * @var array<int, array{id: string, type: string, status: string, notes: string[]}>
	 */
	private array $entries = [];

	public function add( string $id, string $type, string $status, array $notes = [] ): self {
		$this->entries[] = [
			'id' => $id,
			'type' => $type,
			'status' => $status,
			'notes' => array_values( array_unique( $notes ) ),
		];

		return $this;
	}

	public function get_entries(): array {
		return $this->entries;
	}

	public function to_array(): array {
		$counts = [
			self::CONVERTED => 0,
			self::PARTIAL => 0,
			self::KEPT_LEGACY => 0,
		];

		foreach ( $this->entries as $entry ) {
			++$counts[ $entry['status'] ];
		}

		return [
			'total' => count( $this->entries ),
			'counts' => $counts,
			'entries' => $this->entries,
		];
	}
}
