<?php

namespace Elementor\Modules\WidgetsLibrary;

use Elementor\Core\Utils\Version;
use Elementor\Includes\EditorAssetsAPI;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Catalog {
	const BASE_URL = EditorAssetsAPI::PRODUCTION_URL . '/widgets-library/v1/';
	const CATALOG_URL = self::BASE_URL . 'catalog.json';
	const CACHE_KEY = '_elementor_widgets_library';
	const WIDGETS_KEY = 'widgets';
	const RETRY_LIMIT_KEY = 'elementor_widgets_library_retry_limit';
	const RETRY_LIMIT_SECONDS = 10;

	const REQUIRED_WIDGET_TEXTS = [ 'id', 'title' ];
	const WIDGET_TEXTS = [ 'description', 'added_at' ];
	const VERSION_NUMBERS = [ 'version', 'minimum_core_version', 'minimum_pro_version' ];
	const VERSION_FILE_KEYS = [ 'file', 'checksum' ];

	/**
	 * @return array|null The valid widgets with their valid versions, or null when the catalog can't be loaded.
	 */
	public function get_widgets( bool $is_retry = false ): ?array {
		$widgets = $this->create_assets_api()->get_assets_data( $is_retry && $this->start_retry() );

		if ( empty( $widgets ) ) {
			return null;
		}

		$widgets = array_filter( $widgets, fn ( $widget ) => $this->is_valid_widget( $widget ) );
		$widgets = array_map( fn ( array $widget ) => $this->keep_valid_versions( $widget ), $widgets );

		return array_values( array_filter( $widgets, fn ( array $widget ) => ! empty( $widget['versions'] ) ) );
	}

	private function start_retry(): bool {
		if ( get_transient( self::RETRY_LIMIT_KEY ) ) {
			return false;
		}

		return set_transient( self::RETRY_LIMIT_KEY, true, self::RETRY_LIMIT_SECONDS );
	}

	private function create_assets_api(): EditorAssetsAPI {
		return new EditorAssetsAPI( [
			EditorAssetsAPI::ASSETS_DATA_URL => self::CATALOG_URL,
			EditorAssetsAPI::ASSETS_DATA_TRANSIENT_KEY => self::CACHE_KEY,
			EditorAssetsAPI::ASSETS_DATA_KEY => self::WIDGETS_KEY,
		] );
	}

	private function is_valid_widget( $widget ): bool {
		return is_array( $widget )
			&& $this->has_non_empty_strings( $widget, self::REQUIRED_WIDGET_TEXTS )
			&& $this->has_strings( $widget, self::WIDGET_TEXTS )
			&& $this->is_list_of_strings( $widget['keywords'] ?? null )
			&& $this->is_list_of_strings( $widget['categories'] ?? null )
			&& ! empty( $widget['categories'] )
			&& $this->is_list_of_strings( $widget['images'] ?? null )
			&& ! empty( $widget['images'] )
			&& is_array( $widget['versions'] ?? null );
	}

	private function keep_valid_versions( array $widget ): array {
		$widget['versions'] = array_values( array_filter( $widget['versions'], fn ( $version ) => $this->is_valid_version( $version ) ) );

		return $widget;
	}

	private function is_valid_version( $version ): bool {
		if ( ! is_array( $version ) || ! $this->has_non_empty_strings( $version, array_merge( self::VERSION_NUMBERS, self::VERSION_FILE_KEYS ) ) ) {
			return false;
		}

		foreach ( self::VERSION_NUMBERS as $key ) {
			if ( ! Version::is_valid_version( $version[ $key ] ) ) {
				return false;
			}
		}

		return true;
	}

	private function has_non_empty_strings( array $data, array $keys ): bool {
		foreach ( $keys as $key ) {
			if ( ! is_string( $data[ $key ] ?? null ) || '' === trim( $data[ $key ] ) ) {
				return false;
			}
		}

		return true;
	}

	private function has_strings( array $data, array $keys ): bool {
		foreach ( $keys as $key ) {
			if ( ! is_string( $data[ $key ] ?? null ) ) {
				return false;
			}
		}

		return true;
	}

	private function is_list_of_strings( $value ): bool {
		return is_array( $value ) && count( array_filter( $value, 'is_string' ) ) === count( $value );
	}
}
