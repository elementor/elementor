<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Core\Base\Document;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Applies the link/Menu nesting rules to every document save, which covers the editor, REST, import and templates.
 * It never fails a save: whatever would break the rules is filtered out and logged.
 */
class Nesting_Save_Guard {

	const FIELD_ELEMENTS = 'elements';

	private array $omitted = [];

	public function register(): void {
		// Runs after the other save filters so nothing can reintroduce a violation after the guard ran.
		add_filter( 'elementor/document/save/data', [ $this, 'filter_save_data' ], 100, 2 );
		add_filter( 'elementor/documents/ajax_save/return_data', [ $this, 'add_omitted_to_save_response' ] );
	}

	public function filter_save_data( $data, $document ) {
		if ( ! is_array( $data ) || ! $document instanceof Document ) {
			return $data;
		}

		if ( empty( $data[ self::FIELD_ELEMENTS ] ) || ! is_array( $data[ self::FIELD_ELEMENTS ] ) ) {
			return $data;
		}

		$this->omitted = [];

		// Most saves have no violations at all, so the stored tree is only read once something was found.
		$result = Nesting_Guard::sanitize( $data[ self::FIELD_ELEMENTS ], [] );

		if ( empty( $result['omitted'] ) ) {
			return $data;
		}

		$persisted = $document->get_elements_data();
		$baseline = Nesting_Guard::collect_violation_keys( is_array( $persisted ) ? $persisted : [] );

		$result = Nesting_Guard::sanitize( $data[ self::FIELD_ELEMENTS ], [], $baseline );

		if ( empty( $result['omitted'] ) ) {
			return $data;
		}

		$data[ self::FIELD_ELEMENTS ] = $result['nodes'];

		Plugin::$instance->logger->warning(
			'Filtered out invalid link/Menu nesting during document save.',
			[
				'document_id' => $document->get_main_id(),
				'omitted' => array_map(
					fn( array $entry ) => [
						'action' => $entry['action'],
						'element_id' => $entry['element_id'],
						'element_type' => $entry['element_type'],
						'conflicts_with' => $entry['conflicts_with'],
					],
					$result['omitted']
				),
			]
		);

		$this->omitted = $result['omitted'];

		return $data;
	}

	public function add_omitted_to_save_response( $return_data ) {
		if ( ! empty( $this->omitted ) && is_array( $return_data ) ) {
			$return_data['nesting_omitted'] = array_map(
				fn( array $entry ) => array_diff_key( $entry, [
					'path' => true,
					'kind' => true,
				] ),
				$this->omitted
			);
		}

		$this->omitted = [];

		return $return_data;
	}
}
