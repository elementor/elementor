<?php

namespace Elementor\Modules\Interactions\Code_Effects\ImportExport;

use Elementor\App\Modules\ImportExport\Processes\Export;
use Elementor\App\Modules\ImportExport\Processes\Import;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Import_Export {
	const FILE_NAME = 'code-effects';

	public function register_hooks() {
		add_action( 'elementor/import-export/export-kit', function ( Export $export ) {
			$export->register( new Export_Runner() );
		} );

		add_action( 'elementor/import-export/import-kit', function ( Import $import ) {
			$import->register( new Import_Runner() );
		} );
	}
}
