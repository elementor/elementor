<?php
namespace Elementor\Core\Editor\Loader;

use Elementor\Modules\AtomicWidgets\OptIn\Opt_In;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Elementor loading indicators.
 *
 * Editor V4 (atomic) users get the ring loader; everyone else keeps the legacy four-box loader.
 */
class Editor_Loading {
	public static function is_atomic(): bool {
		return Plugin::$instance->experiments->is_feature_active( Opt_In::EXPERIMENT_NAME );
	}

	/**
	 * Print the full loader: the Elementor mark with the loading indication around it.
	 */
	public static function print_loader(): void {
		$template = self::is_atomic() ? 'loader-atomic' : 'loader-legacy';

		include __DIR__ . "/templates/{$template}.php";
	}

	/**
	 * Print the ring on its own (Editor V4 only), for compact spinners.
	 */
	public static function print_ring( string $ring_class = '' ): void {
		include __DIR__ . '/templates/loader-ring.php';
	}
}
