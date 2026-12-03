<?php

namespace Elementor\Modules\EditorExperience;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Module extends BaseModule {

	const EXPERIMENT_NAME = 'e_editor_experience';
	const PACKAGES = [ 'editor-atomic-elements-panel' ];

	public function get_name(): string {
		return 'editor-experience';
	}

	public static function get_experimental_data() {
		return [
			'name' => self::EXPERIMENT_NAME,
			'title' => esc_html__( 'Editor Experience', 'elementor' ),
			'description' => esc_html__( 'A streamlined editing experience with a dedicated navigation sidebar, an Atomic elements panel, and a My Widgets area, making it easier to navigate the Editor, find the right elements, and access your custom widgets.', 'elementor' ),
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_STABLE,
			'new_site' => [
				'default_active' => true,
				'minimum_installation_version' => '4.5.0',
			],
			// Not a `dependencies` entry: the Atomic Elements experiment is hidden, and dependencies on hidden experiments are not supported.
			'hidden' => ! Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME ),
		];
	}

	public static function is_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( self::EXPERIMENT_NAME )
			&& Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME );
	}

	public function __construct() {
		parent::__construct();

		add_filter( 'elementor/editor/v2/packages', fn( $packages ) => $this->add_packages( $packages ) );

		add_action(
			'elementor/experiments/feature-state-change/' . AtomicWidgetsModule::EXPERIMENT_NAME,
			fn() => $this->on_atomic_widgets_state_change()
		);
	}

	private function add_packages( $packages ) {
		if ( ! self::is_active() ) {
			return $packages;
		}

		return array_merge( $packages, self::PACKAGES );
	}

	private function on_atomic_widgets_state_change(): void {
		$experiments = Plugin::$instance->experiments;

		if (
			$experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME )
			|| ! $experiments->is_feature_active( self::EXPERIMENT_NAME )
		) {
			return;
		}

		// Save an explicit inactive state, so it stays off when Atomic Elements is turned back on (new sites default to active).
		$experiments->set_feature_state( self::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
	}
}
