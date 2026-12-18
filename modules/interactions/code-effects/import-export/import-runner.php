<?php

namespace Elementor\Modules\Interactions\Code_Effects\ImportExport;

use Elementor\App\Modules\ImportExport\Runners\Import\Import_Runner_Base;
use Elementor\App\Modules\ImportExport\Utils as ImportExportUtils;
use Elementor\Modules\Interactions\Code_Effects\Code_Effects_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Import_Runner extends Import_Runner_Base {
	public static function get_name(): string {
		return Import_Export::FILE_NAME;
	}

	public function should_import( array $data ) {
		return (
			isset( $data['include'] ) &&
			in_array( 'settings', $data['include'], true ) &&
			! empty( $data['extracted_directory_path'] )
		);
	}

	public function import( array $data, array $imported_data ) {
		$file_name = Import_Export::FILE_NAME;
		$payload = ImportExportUtils::read_json_file( "{$data['extracted_directory_path']}/{$file_name}.json" );

		if ( ! $payload || empty( $payload['items'] ) || ! is_array( $payload['items'] ) ) {
			return [];
		}

		$items = array_map( function ( array $item ) {
			$item['scope'] = Code_Effects_Repository::SCOPE_GLOBAL;

			return $item;
		}, $payload['items'] );

		return [
			'id_map' => Code_Effects_Repository::make()->import_entities( $items ),
		];
	}
}
