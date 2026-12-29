<?php

namespace Elementor\Modules\Interactions\ImportExportCustomization;

use Elementor\App\Modules\ImportExportCustomization\Processes\Import;
use Elementor\Modules\Interactions\ImportExportCustomization\Runners\Import as Import_Runner;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Import_Export_Customization {
	public function register_hooks() {
		add_action( 'elementor/import-export-customization/import-kit', function ( Import $import ) {
			$import->register( new Import_Runner(), Import::PRIORITY_CODE_EFFECTS );
		} );
	}
}
