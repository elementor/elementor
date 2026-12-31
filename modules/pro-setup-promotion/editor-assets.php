<?php

namespace Elementor\Modules\ProSetupPromotion;

use Elementor\Includes\EditorAssetsAPI;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Editor_Assets {

	const TRANSIENT_KEY = 'elementor_pro_setup_panel_v2_promotion_assets_data';

	public static function get_assets_data(): array {
		$api = new EditorAssetsAPI( [
			EditorAssetsAPI::ASSETS_DATA_TRANSIENT_KEY => self::TRANSIENT_KEY,
			EditorAssetsAPI::ASSETS_DATA_URL => EditorAssetsAPI::PRODUCTION_URL . '/editor-promotions/v1/pro-setup-panel-v2.json',
			EditorAssetsAPI::ASSETS_DATA_KEY => 'pro-setup-panel-v2',
		] );

		$assets = $api->get_assets_data();

		return apply_filters( 'elementor/pro_setup_promotion/editor_assets', $assets );
	}

	public static function is_enabled(): bool {
		$assets = self::get_assets_data();

		// Visibility requires a published CDN asset with is_active; missing/failed fetch keeps the promotion off.
		return ! empty( $assets['is_active'] );
	}
}
