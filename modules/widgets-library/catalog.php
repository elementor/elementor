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

	const VERSION_NUMBERS = [ 'version', 'minimum_core_version', 'minimum_pro_version' ];
	const WIDGET_LISTS = [ 'keywords', 'categories', 'images', 'versions' ];

	const NON_EMPTY_TEXT_SCHEMA = [
		'type' => 'string',
		'pattern' => '\S',
	];

	const WIDGET_SCHEMA = [
		'type' => 'object',
		'required' => [ 'id', 'title', 'description', 'added_at', 'keywords', 'categories', 'images', 'versions' ],
		'properties' => [
			'id' => self::NON_EMPTY_TEXT_SCHEMA,
			'title' => self::NON_EMPTY_TEXT_SCHEMA,
			'description' => [ 'type' => 'string' ],
			'added_at' => [ 'type' => 'string' ],
			'keywords' => [
				'type' => 'array',
				'items' => [ 'type' => 'string' ],
			],
			'categories' => [
				'type' => 'array',
				'items' => [ 'type' => 'string' ],
				'minItems' => 1,
			],
			'images' => [
				'type' => 'array',
				'items' => [ 'type' => 'string' ],
				'minItems' => 1,
			],
			'versions' => [ 'type' => 'array' ],
		],
	];

	const VERSION_SCHEMA = [
		'type' => 'object',
		'required' => [ 'version', 'minimum_core_version', 'minimum_pro_version', 'file', 'checksum' ],
		'properties' => [
			'version' => self::NON_EMPTY_TEXT_SCHEMA,
			'minimum_core_version' => self::NON_EMPTY_TEXT_SCHEMA,
			'minimum_pro_version' => self::NON_EMPTY_TEXT_SCHEMA,
			'file' => self::NON_EMPTY_TEXT_SCHEMA,
			'checksum' => self::NON_EMPTY_TEXT_SCHEMA,
		],
	];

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
		return $this->matches_schema( $widget, self::WIDGET_SCHEMA ) && $this->has_only_real_lists( $widget );
	}

	private function keep_valid_versions( array $widget ): array {
		$widget['versions'] = array_values( array_filter( $widget['versions'], fn ( $version ) => $this->is_valid_version( $version ) ) );

		return $widget;
	}

	private function is_valid_version( $version ): bool {
		if ( ! $this->matches_schema( $version, self::VERSION_SCHEMA ) ) {
			return false;
		}

		foreach ( self::VERSION_NUMBERS as $key ) {
			if ( ! Version::is_valid_version( $version[ $key ] ) ) {
				return false;
			}
		}

		return true;
	}

	private function matches_schema( $value, array $schema ): bool {
		return true === rest_validate_value_from_schema( $value, $schema );
	}

	/**
	 * The WordPress validator also accepts a comma-separated string as an array.
	 */
	private function has_only_real_lists( array $widget ): bool {
		foreach ( self::WIDGET_LISTS as $key ) {
			if ( ! is_array( $widget[ $key ] ) ) {
				return false;
			}
		}

		return true;
	}
}
