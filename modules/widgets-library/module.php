<?php

namespace Elementor\Modules\WidgetsLibrary;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Common\Modules\Connect\Module as Connect_Module;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\EditorExperience\Module as Editor_Experience_Module;
use Elementor\Modules\WidgetsLibrary\Connect\Widgets_Library as Widgets_Library_Connect_App;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {
	const MODULE_NAME = 'widgets-library';
	const EXPERIMENT_NAME = 'e_widgets_library';

	const PACKAGES = [
		'editor-widgets-library',
	];

	public function get_name() {
		return self::MODULE_NAME;
	}

	public static function get_experimental_data() {
		return [
			'name' => self::EXPERIMENT_NAME,
			'title' => esc_html__( 'Widgets Library', 'elementor' ),
			'description' => esc_html__( 'Enable the widgets library: ready-made widgets to add to your site.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		];
	}

	/**
	 * Not a `dependencies` entry: the Composite Widgets experiment is hidden, and dependencies on hidden experiments are not supported.
	 */
	public static function is_active() {
		return Plugin::$instance->experiments->is_feature_active( Composite_Widgets_Module::EXPERIMENT_NAME )
			&& Composite_Widgets_Module::is_active();
	}

	public function __construct() {
		parent::__construct();

		$version_picker = new Version_Picker( ELEMENTOR_VERSION, Utils::has_pro() ? ELEMENTOR_PRO_VERSION : null );

		( new Widgets_Library_REST_API( new Catalog(), $version_picker, new Consent() ) )->register_hooks();

		add_action( 'elementor/connect/apps/register', function ( Connect_Module $connect_module ) {
			$connect_module->register_app( 'widgets-library', Widgets_Library_Connect_App::get_class_name() );
		} );

		add_filter( 'elementor/editor/v2/packages', fn ( array $packages ) => array_merge( $packages, self::PACKAGES ) );
		add_action( 'elementor/editor/templates/panel/elements/categories/before', fn () => $this->render_classic_panel_button() );
	}

	/**
	 * The atomic elements panel has its own buttons, but it's not loaded when Editor Experience is off.
	 */
	private function render_classic_panel_button(): void {
		if ( Editor_Experience_Module::is_active() ) {
			return;
		}
		?>
		<div class="elementor-panel-widgets-library">
			<button type="button" class="elementor-button e-btn-txt e-btn-txt-border" aria-haspopup="dialog" data-widgets-library-open>
				<?php echo esc_html__( 'Widgets library', 'elementor' ); ?>
			</button>
		</div>
		<?php
	}
}
