<?php

namespace Elementor\Modules\Interactions\Code_Effects;

use Elementor\Modules\Interactions\Code_Effects\ImportExport\Import_Export;
use Elementor\Modules\Interactions\Code_Effects\Utils\Template_Library_Code_Effects;
use Elementor\Modules\Interactions\Module as Interactions_Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Module {
	public function register_hooks(): void {
		( new Code_Effect_Post_Type() )->register();
		( new Code_Effects_REST_API() )->register_hooks();
		( new Import_Export() )->register_hooks();

		add_filter(
			'elementor/template_library/export/build_snapshots',
			[ Template_Library_Code_Effects::class, 'add_snapshot' ],
			10,
			4
		);

		add_filter(
			'elementor/template_library/get_data/extract_snapshots',
			[ Template_Library_Code_Effects::class, 'extract_snapshot' ],
			10,
			3
		);

		add_filter(
			'elementor/template_library/import/process_content',
			[ Template_Library_Code_Effects::class, 'process_import' ],
			25,
			3
		);

		add_action(
			'elementor/template-library/after_save_template',
			[ Template_Library_Code_Effects::class, 'after_save_template' ],
			10,
			2
		);
	}

	public static function register_when_active(): void {
		if ( ! Interactions_Module::is_code_interactions_active() ) {
			return;
		}

		( new self() )->register_hooks();
	}
}
