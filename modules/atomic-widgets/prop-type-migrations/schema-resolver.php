<?php

namespace Elementor\Modules\AtomicWidgets\PropTypeMigrations;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Schema;
use Elementor\Modules\GlobalClasses\Utils\Atomic_Elements_Utils;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Schema_Resolver {
	const WIDGET_SETTINGS_PATH = 'settings';
	const STYLE_VARIANTS_PATH = 'variants';
	const STYLE_PROPS_PATH = 'props';
	const INTERACTIONS_ITEMS_PATH = 'items';
	const INTERACTIONS_PATH = 'interactions';
	const WIDGET_CONFIG_PATH = [ Widget_Markers::WIDGET_KEY, Widget_Markers::CONFIG_KEY ];

	/**
	 * Filters the settings schema of a composite widget copy's `widget.config`, by widget id.
	 *
	 * @internal Not a public API yet.
	 */
	const WIDGET_CONFIG_SCHEMA_FILTER = 'elementor/atomic-widgets/prop-type-migrations/widget-config-schema';

	private static ?string $widget_context = null;

	private static ?string $widget_marker_context = null;

	private static ?array $widget_config_schema = null;

	public static function update_widget_context( array $data ): void {
		if ( isset( $data['elType'] ) || isset( $data['widgetType'] ) ) {
			self::$widget_context = $data['widgetType'] ?? $data['elType'] ?? null;
		}
	}

	public static function get_widget_context(): ?string {
		return self::$widget_context;
	}

	/**
	 * The walker reaches an element's `widget` marker after its `elements`, so the element context is a
	 * descendant's by then: the marker's own id is kept instead.
	 */
	public static function update_widget_marker_context( array $data, array $path ): void {
		if ( Widget_Markers::WIDGET_KEY !== end( $path ) ) {
			return;
		}

		self::$widget_marker_context = is_string( $data['id'] ?? null ) ? $data['id'] : null;
		self::$widget_config_schema = null;
	}

	public static function resolve( string $key, array $path ): ?Prop_Type {
		if ( self::is_widget_config_path( $path ) ) {
			return self::resolve_widget_config( $key );
		}

		if ( in_array( self::WIDGET_SETTINGS_PATH, $path, true ) && self::$widget_context ) {
			$widget_context = self::make_widget_context( self::$widget_context );
			return $widget_context['schema'][ $key ] ?? null;
		} elseif ( in_array( self::STYLE_VARIANTS_PATH, $path, true ) && in_array( self::STYLE_PROPS_PATH, $path, true ) ) {
			$style_schema = Style_Schema::get();
			return $style_schema[ $key ] ?? null;
		} elseif ( in_array( self::INTERACTIONS_PATH, $path, true ) && in_array( self::INTERACTIONS_ITEMS_PATH, $path, true ) ) {
			$interactions_schema = Interactions_Schema::get();
			return $interactions_schema[ self::INTERACTIONS_ITEMS_PATH ][0] ?? null;
		}

		return null;
	}

	/**
	 * @param array $path Ends with the key being resolved.
	 */
	private static function is_widget_config_path( array $path ): bool {
		$parent_path = array_slice( $path, 0, -1 );

		return array_slice( $parent_path, -count( self::WIDGET_CONFIG_PATH ) ) === self::WIDGET_CONFIG_PATH;
	}

	private static function resolve_widget_config( string $key ): ?Prop_Type {
		if ( ! self::$widget_marker_context ) {
			return null;
		}

		$prop_type = self::get_widget_config_schema()[ $key ] ?? null;

		return $prop_type instanceof Prop_Type ? $prop_type : null;
	}

	private static function get_widget_config_schema(): array {
		if ( null === self::$widget_config_schema ) {
			$schema = apply_filters( self::WIDGET_CONFIG_SCHEMA_FILTER, [], self::$widget_marker_context );
			self::$widget_config_schema = is_array( $schema ) ? $schema : [];
		}

		return self::$widget_config_schema;
	}

	private static function make_widget_context( string $element_type ): ?array {
		$schema = self::get_widget_schema( $element_type );

		if ( ! $schema ) {
			return null;
		}

		return [
			'schema' => $schema,
			'element_type' => $element_type,
		];
	}

	public static function get_widget_schema( string $element_type ): ?array {
		$instance = Atomic_Elements_Utils::get_element_instance( $element_type );

		if ( ! $instance || ! method_exists( $instance, 'get_props_schema' ) ) {
			return null;
		}

		$schema = call_user_func( [ $instance, 'get_props_schema' ] );

		return is_array( $schema ) && ! empty( $schema ) ? $schema : null;
	}
}
