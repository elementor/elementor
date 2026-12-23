<?php

namespace Elementor\Modules\DefaultStyles\ImportExportCustomization;

use Elementor\App\Modules\ImportExportCustomization\Processes\Export;
use Elementor\App\Modules\ImportExportCustomization\Processes\Import;
use Elementor\Modules\DefaultStyles\ImportExportCustomization\Runners\Export as Export_Runner;
use Elementor\Modules\DefaultStyles\ImportExportCustomization\Runners\Import as Import_Runner;

class Import_Export_Customization {
	const DIRECTORY_NAME = 'default-styles';

	public function register_hooks() {
		add_action( 'elementor/import-export-customization/export-kit', function ( Export $export ): void {
			$export->register( new Export_Runner() );
		} );

		add_action( 'elementor/import-export-customization/import-kit', function ( Import $import ): void {
			$import->register( new Import_Runner() );
		} );
	}
}
