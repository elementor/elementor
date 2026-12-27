<?php

namespace Elementor\App\Modules\ImportExport\Runners\Import;

use Elementor\App\Modules\ImportExport\Module;
use Elementor\Core\Utils\Collection;
use Elementor\Core\Utils\Plugins_Manager;
use Elementor\Core\Utils\Str;
use Elementor\Plugin;

class Plugins extends Import_Runner_Base {

	/**
	 * @var Plugins_Manager
	 */
	private $plugins_manager;

	public function __construct( $plugins_manager = null ) {
		if ( $plugins_manager ) {
			$this->plugins_manager = $plugins_manager;
		} else {
			$this->plugins_manager = new Plugins_Manager();
		}
	}

	public static function get_name(): string {
		return 'plugins';
	}

	public function should_import( array $data ) {
		return (
			isset( $data['include'] ) &&
			in_array( 'plugins', $data['include'], true ) &&
			! empty( $data['manifest']['plugins'] ) &&
			! empty( $data['selected_plugins'] )
		);
	}

	public function import( array $data, array $imported_data ) {
		$plugins = $data['selected_plugins'];

		$plugins_collection = ( new Collection( $plugins ) )
			->map( function ( $item ) {
				if ( ! Str::ends_with( $item['plugin'], '.php' ) ) {
					$item['plugin'] .= '.php';
				}
				return $item;
			} );

		$slugs = $plugins_collection
			->map( function ( $item ) {
				return $item['plugin'];
			} )
			->all();

		$this->ensure_user_can_import_plugins( $slugs );

		$installed = $this->plugins_manager->install( $slugs );
		$activated = $this->plugins_manager->activate( $installed['succeeded'] );

		$ordered_activated_plugins = $plugins_collection
			->filter( function ( $item ) use ( $activated ) {
				return in_array( $item['plugin'], $activated['succeeded'], true );
			} )
			->map( function ( $item ) {
				return $item['name'];
			} )
			->all();

		$result['plugins'] = $ordered_activated_plugins;

		return $result;
	}

	private function ensure_user_can_import_plugins( array $slugs ): void {
		$installed_plugins = Plugin::$instance->wp->get_plugins()->keys()->all();

		$slugs = array_filter( $slugs, function ( $slug ) use ( $installed_plugins ) {
			return ! ( in_array( $slug, $installed_plugins, true ) && Plugin::$instance->wp->is_plugin_active( $slug ) );
		} );

		if ( empty( $slugs ) ) {
			return;
		}

		if ( ! current_user_can( 'activate_plugins' ) ) {
			throw new \Error( Module::PLUGIN_PERMISSIONS_ERROR_KEY ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
		}

		$has_plugins_to_install = ! empty( array_diff( $slugs, $installed_plugins ) );

		if ( $has_plugins_to_install && ! current_user_can( 'install_plugins' ) ) {
			throw new \Error( Module::PLUGIN_PERMISSIONS_ERROR_KEY ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
		}

		if ( $this->has_network_only_plugins( array_intersect( $slugs, $installed_plugins ) ) ) {
			throw new \Error( Module::PLUGIN_PERMISSIONS_ERROR_KEY ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
		}
	}

	private function has_network_only_plugins( array $installed_slugs ): bool {
		if ( ! is_multisite() || current_user_can( 'manage_network_plugins' ) ) {
			return false;
		}

		foreach ( $installed_slugs as $slug ) {
			if ( is_network_only_plugin( $slug ) ) {
				return true;
			}
		}

		return false;
	}
}
