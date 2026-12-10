<?php

namespace Elementor\Modules\AtomicWidgets\StructureIndications;

use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Widget_Styles;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Interactions and Custom CSS indications, and a filter for them, in the Structure panel. V4 users only.
 */
class Structure_Indications {
	const PACKAGE = 'editor-navigator-indications';
	const CONFIG_KEY = 'structureIndications';

	public static function is_enabled(): bool {
		return Atomic_Widgets_Module::is_active()
			&& Plugin::$instance->experiments->is_feature_active( Opt_In::EXPERIMENT_NAME );
	}

	public static function is_custom_css_available(): bool {
		return Atomic_Widget_Styles::is_custom_css_available();
	}

	public function register_hooks() {
		add_filter( 'elementor/editor/v2/packages', fn ( $packages ) => $this->add_package( $packages ) );
		add_filter( 'elementor/editor/localize_settings', fn ( $settings ) => $this->add_config( $settings ) );
	}

	private function add_package( array $packages ): array {
		if ( ! self::is_enabled() ) {
			return $packages;
		}

		$packages[] = self::PACKAGE;

		return $packages;
	}

	private function add_config( array $settings ): array {
		if ( ! self::is_enabled() ) {
			return $settings;
		}

		$settings[ self::CONFIG_KEY ] = [
			'isCustomCssAvailable' => self::is_custom_css_available(),
		];

		return $settings;
	}
}
