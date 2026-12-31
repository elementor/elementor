<?php

namespace Elementor\Modules\Interactions\ImportExportCustomization\Runners;

use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Import_Runner_Base;
use Elementor\Modules\Interactions\Code_Effect_Files;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Import extends Import_Runner_Base {
	public static function get_name(): string {
		return 'code-effects';
	}

	public function should_import( array $data ) {
		return ! empty( $data['extracted_directory_path'] )
			&& Code_Effect_Files::is_import_confirmed( $data['customization'] ?? null )
			&& Code_Effect_Files::directory_has_files( $data['extracted_directory_path'] );
	}

	public function import( array $data, array $imported_data ) {
		return [
			self::get_name() => Code_Effect_Files::import_from_directory( $data['extracted_directory_path'] ),
		];
	}
}
