<?php

namespace Elementor\Modules\Interactions\Code_Effects\ImportExport;

use Elementor\App\Modules\ImportExport\Runners\Export\Export_Runner_Base;
use Elementor\Modules\Interactions\Code_Effects\Code_Effects_Repository;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Export_Runner extends Export_Runner_Base {
	public static function get_name(): string {
		return Import_Export::FILE_NAME;
	}

	public function should_export( array $data ) {
		return (
			isset( $data['include'] ) &&
			in_array( 'settings', $data['include'], true )
		);
	}

	public function export( array $data ) {
		$global_entities = array_values( array_filter(
			Code_Effects_Repository::make()->all(),
			fn( array $entity ) => Code_Effects_Repository::SCOPE_GLOBAL === ( $entity['scope'] ?? '' )
		) );

		if ( empty( $global_entities ) ) {
			return [
				'files' => [],
				'manifest' => [],
			];
		}

		return [
			'files' => [
				'path' => Import_Export::FILE_NAME,
				'data' => [ 'items' => $global_entities ],
			],
		];
	}
}
