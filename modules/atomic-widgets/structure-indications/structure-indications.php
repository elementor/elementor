<?php

namespace Elementor\Modules\AtomicWidgets\StructureIndications;

use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Interactions and Custom CSS badges, plus the filter, in the Structure panel. V4 users only.
 */
class Structure_Indications {
	const PACKAGE = 'editor-navigator-indications';
	const CONFIG_KEY = 'structureIndications';
	const CUSTOM_CSS_LICENSE_FEATURE = 'atomic-custom-css';

	/**
	 * Pro versions before this one ship Custom CSS without a license check
	 * (same rule as `Atomic_Widget_Styles::get_license_based_filtered_styles()`).
	 */
	const PRO_VERSION_WITH_CUSTOM_CSS_LICENSING = '3.35';

	public static function is_enabled(): bool {
		return Atomic_Widgets_Module::is_active()
			&& Plugin::$instance->experiments->is_feature_active( Opt_In::EXPERIMENT_NAME );
	}

	public static function is_custom_css_available(): bool {
		if ( ! Utils::has_pro() || ! defined( 'ELEMENTOR_PRO_VERSION' ) ) {
			return false;
		}

		if ( version_compare( ELEMENTOR_PRO_VERSION, self::PRO_VERSION_WITH_CUSTOM_CSS_LICENSING, '<' ) ) {
			return true;
		}

		if ( ! class_exists( '\ElementorPro\License\API' ) ) {
			return false;
		}

		return \ElementorPro\License\API::is_licence_has_feature( self::CUSTOM_CSS_LICENSE_FEATURE );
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
