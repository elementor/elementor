<?php

namespace Elementor\Modules\EditorAtomicPanel;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Module extends BaseModule {

	const EXPERIMENT_NAME = 'e_editor_atomic_panel';
	const CREATIVE_TAB_EXPERIMENT = 'e_editor_creative_tab';
	const PACKAGES = [ 'editor-atomic-elements-panel' ];

	public function get_name(): string {
		return 'editor-atomic-panel';
	}

	public static function get_experimental_data() {
		return [
			'name' => self::EXPERIMENT_NAME,
			'title' => esc_html__( 'Editor Atomic Panel', 'elementor' ),
			'description' => esc_html__( 'Atomic elements panel in the editor.', 'elementor' ),
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
			'hidden' => true,
		];
	}

	public static function is_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( self::EXPERIMENT_NAME )
			&& Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME );
	}

	public function __construct() {
		parent::__construct();

		$this->register_creative_tab_experiment();

		add_filter( 'elementor/editor/v2/packages', fn( $packages ) => $this->add_packages( $packages ) );
	}

	private function register_creative_tab_experiment(): void {
		Plugin::$instance->experiments->add_feature( [
			'name' => self::CREATIVE_TAB_EXPERIMENT,
			'title' => esc_html__( 'Creative tab', 'elementor' ),
			'description' => esc_html__( 'Show the Creative ideas tab in the atomic Add panel.', 'elementor' ),
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
			'hidden' => true,
			'dependencies' => [
				self::EXPERIMENT_NAME,
				AtomicWidgetsModule::EXPERIMENT_NAME,
			],
		] );
	}

	private function add_packages( $packages ) {
		if ( ! self::is_active() ) {
			return $packages;
		}

		return array_merge( $packages, self::PACKAGES );
	}
}
