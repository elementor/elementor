<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropsResolver\Render_Props_Resolver;
use Elementor\Modules\AtomicWidgets\PropTypes\Prop_Sensitivity;
use Elementor\Modules\AtomicWidgets\Styles\Local_Style_Serializer;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Element_Types;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Structure_Guard;
use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Part_Classes;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Definitions;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * The atomic widget markers in the page structure: `widget` on an instance root (with its preset choice), `part` and
 * `slot` on its atoms, `repeater` on the root of each repeater item, `submenu` on each Menu entry, and each part's `widget_styles`.
 */
class Widget_Structure_View {

	const UNAVAILABLE_KEY = 'unavailable';
	const UNAVAILABLE_PRO_REQUIRED = 'pro_required';
	const REPEATER_KEY = 'repeater';
	const SUBMENU_KEY = 'submenu';
	const WIDGET_STYLES_KEY = 'widget_styles';
	const PRESETS_KEY = 'presets';
	const STYLES_KEY = 'styles';
	const SETTINGS_KEY = 'settings';
	const SUPERSEDED_BY_KEY = 'superseded_by';

	/**
	 * The preset choice, plain widget settings and newer widget (if any) of every registered widget root, and, when asked, each part's
	 * widget styles.
	 *
	 * @return array{presets: array<string, array<string, string>>, settings: array<string, array>, styles: array<string, array>, superseded_by: array<string, string>}
	 */
	public static function index_widgets( array $elements, Widgets_Definitions_Registry $registry, bool $with_styles ): array {
		$index = [
			self::PRESETS_KEY => [],
			self::SETTINGS_KEY => [],
			self::STYLES_KEY => [],
			self::SUPERSEDED_BY_KEY => [],
		];

		Plugin::$instance->db->iterate_data( $elements, function ( array $node ) use ( $registry, $with_styles, &$index ) {
			$widget_marker = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );
			$definition = empty( $widget_marker ) ? null : $registry->get( $widget_marker['id'] );

			if ( $definition && is_string( $node['id'] ?? null ) ) {
				$index[ self::PRESETS_KEY ][ $node['id'] ] = Preset_Values::get_active( $definition, $widget_marker );
				$index[ self::SETTINGS_KEY ][ $node['id'] ] = self::get_plain_settings( $definition, $widget_marker );

				if ( isset( $definition[ Widgets_Definitions_Registry::SUPERSEDED_BY_KEY ] ) ) {
					$index[ self::SUPERSEDED_BY_KEY ][ $node['id'] ] = $definition[ Widgets_Definitions_Registry::SUPERSEDED_BY_KEY ];
				}

				if ( $with_styles ) {
					self::index_part_styles( $index[ self::STYLES_KEY ], $node, $definition, $widget_marker );
				}
			}

			return $node;
		} );

		return $index;
	}

	/**
	 * @param array                                $skeleton
	 * @param array                                $node
	 * @param array<string, string>                $repeater_item_ids         Repeater item element id => its repeater id.
	 * @param array<string, array<string, string>> $active_presets_by_root_id Widget root element id => preset id => option id.
	 * @param array<string, array>                 $settings_by_root_id       Widget root element id => plain widget settings.
	 * @param array<string, string>                $superseded_by_root_id     Widget root element id => id of the newer widget.
	 */
	public static function add_markers( array $skeleton, array $node, array $repeater_item_ids = [], array $active_presets_by_root_id = [], array $settings_by_root_id = [], array $superseded_by_root_id = [] ): array {
		$widget = Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( ! empty( $widget ) ) {
			$root_id = $node['id'] ?? '';
			$skeleton[ Widget_Markers::WIDGET_KEY ] = self::build_widget( $widget, $active_presets_by_root_id[ $root_id ] ?? null, $settings_by_root_id[ $root_id ] ?? [], $superseded_by_root_id[ $root_id ] ?? null );
		}

		if ( is_string( $node[ Widget_Markers::PART_KEY ] ?? null ) ) {
			$skeleton[ Widget_Markers::PART_KEY ] = $node[ Widget_Markers::PART_KEY ];
		}

		if ( ! empty( $node[ Widget_Markers::SLOT_KEY ] ) ) {
			$skeleton[ Widget_Markers::SLOT_KEY ] = true;
		}

		if ( isset( $repeater_item_ids[ $node['id'] ?? '' ] ) ) {
			$skeleton[ self::REPEATER_KEY ] = $repeater_item_ids[ $node['id'] ];
		}

		if ( Menu_Element_Types::ENTRY === Nesting_Guard::get_type( $node ) ) {
			$skeleton[ self::SUBMENU_KEY ] = Menu_Structure_Guard::is_submenu_on( $node );
		}

		return $skeleton;
	}

	/**
	 * A part's widget styles layer, in cascade order: its default, then each active preset option that styles it.
	 *
	 * @param array $skeleton
	 * @param array $layers Each is `{ source, preset?, option?, variants }`, from `index_widgets()`.
	 */
	public static function add_widget_styles( array $skeleton, array $layers ): array {
		$widget_styles = [];

		foreach ( $layers as $layer ) {
			$css = Local_Style_Serializer::variants_to_css( $layer[ Part_Classes::VARIANTS_KEY ] );

			if ( '' === $css ) {
				continue;
			}

			$widget_styles[] = array_diff_key( $layer, [ Part_Classes::VARIANTS_KEY => true ] ) + [ 'css' => $css ];
		}

		if ( ! empty( $widget_styles ) ) {
			$skeleton[ self::WIDGET_STYLES_KEY ] = $widget_styles;
		}

		return $skeleton;
	}

	/**
	 * Without a registered definition there is no fallback to apply, so the stored choice is shown as it is.
	 */
	private static function build_widget( array $widget, ?array $active_presets, array $settings, ?string $superseded_by ): array {
		$view = [
			'id' => $widget['id'],
			'version' => $widget['version'],
		];

		if ( null !== $superseded_by ) {
			$view[ self::SUPERSEDED_BY_KEY ] = $superseded_by;
		}

		$stored_presets = $widget[ Preset_Values::VALUES_KEY ][ Preset_Values::PRESETS_KEY ] ?? null;
		$presets = $active_presets ?? ( is_array( $stored_presets ) ? $stored_presets : [] );

		if ( ! empty( $presets ) ) {
			$view[ Preset_Values::VALUES_KEY ] = [ Preset_Values::PRESETS_KEY => $presets ];
		}

		if ( ! empty( $settings ) ) {
			$view[ self::SETTINGS_KEY ] = $settings;
		}

		return $view;
	}

	/**
	 * The stored settings in the plain shape `element_config.<id>.settings` accepts, so a value can be sent back as-is.
	 * Defaults aren't filled in, and keys the widget doesn't declare or that are sensitive are left out.
	 */
	private static function get_plain_settings( array $definition, array $widget_marker ): array {
		$config = $widget_marker[ Widget_Markers::CONFIG_KEY ] ?? null;
		$schema = array_filter(
			$definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [],
			fn ( $prop_type ) => ! Prop_Sensitivity::is_sensitive( $prop_type )
		);

		if ( ! is_array( $config ) || empty( $schema ) ) {
			return [];
		}

		return Render_Props_Resolver::for_plain()->resolve( array_intersect_key( $schema, $config ), $config );
	}

	/**
	 * @param array<string, array> $styles        Part element id => its layers, with variants joined in.
	 * @param array                $root
	 * @param array                $definition
	 * @param array                $widget_marker
	 */
	private static function index_part_styles( array &$styles, array $root, array $definition, array $widget_marker ): void {
		$entries = Part_Classes::get_entries( $definition, $widget_marker );
		$variants_by_class = array_column( Widget_Style_Definitions::build( $definition ), Part_Classes::VARIANTS_KEY, 'id' );

		Template_Parts::walk( $root, function ( array &$part_element, string $part ) use ( $entries, $variants_by_class, &$styles ) {
			$element_id = $part_element['id'] ?? null;

			if ( ! is_string( $element_id ) || empty( $entries[ $part ] ) ) {
				return;
			}

			$styles[ $element_id ] = array_map(
				fn ( array $entry ) => array_diff_key( $entry, [ Part_Classes::CLASS_KEY => true ] ) + [
					Part_Classes::VARIANTS_KEY => $variants_by_class[ $entry[ Part_Classes::CLASS_KEY ] ] ?? [],
				],
				$entries[ $part ]
			);
		} );
	}

	/**
	 * Only the root, flagged: the copy is hidden on the page, so its children and content aren't returned.
	 */
	public static function build_unavailable_site_widget( array $skeleton, array $node ): array {
		unset( $skeleton['elements'] );

		$skeleton[ Widget_Markers::WIDGET_KEY ] = [
			'id' => Widget_Markers::sanitize_widget( $node[ Widget_Markers::WIDGET_KEY ] )['id'],
			self::UNAVAILABLE_KEY => self::UNAVAILABLE_PRO_REQUIRED,
		];

		return $skeleton;
	}
}
