<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `<e-widget configuration-id="x"/>` + `element_config.x = { widget_id, items?, presets?, settings? }` inserts a composite widget instance.
 * Its parts are indexed as `x.<part>`, and each repeater item's parts as `x.<repeater>.<n>.<part>`, so the
 * composition's appliers configure each part with its own schema.
 * Used by MCP's `build-composition` through `Composite_Widget_Placeholders`.
 */
class Widget_Instance_Expander {
	const TAG = 'e-widget';
	const WIDGET_ID_KEY = 'widget_id';
	const ITEMS_KEY = 'items';
	const PART_SEPARATOR = '.';
	const ERROR_CODE = 'elementor_invalid_widget_instance';
	const PART_NOT_FOUND_WARNING = 'widget_part_not_found';
	const PART_REPEATED_WARNING = 'widget_part_repeated';
	const KEY_IGNORED_WARNING = 'widget_config_key_ignored';
	const CONFIG_KEYS = [
		self::WIDGET_ID_KEY,
		self::ITEMS_KEY,
		Widget_Preset_Choice::PRESETS_KEY,
		Widget_Settings_Choice::SETTINGS_KEY,
	];

	/** @var callable(): Widgets_Definitions_Registry */
	private $get_registry;

	private Widget_Instance_Factory $factory;

	/**
	 * @param callable(): Widgets_Definitions_Registry $get_registry Called only when a composition has a widget tag.
	 * @param Widget_Instance_Factory|null             $factory
	 */
	public function __construct( callable $get_registry, ?Widget_Instance_Factory $factory = null ) {
		$this->get_registry = $get_registry;
		$this->factory = $factory ?? new Widget_Instance_Factory();
	}

	public static function get_part_configuration_id( string $configuration_id, string $part ): string {
		return $configuration_id . self::PART_SEPARATOR . $part;
	}

	/**
	 * A Pro features discovery error when this instance can't be added: a site widget without its provider, or a
	 * definition its provider doesn't let be inserted. The composition skips it and builds the rest.
	 * Unknown and archived ids are left to `expand()`, which reports them as invalid.
	 */
	public function get_unavailable_error( array $config ): ?\WP_Error {
		$widget_id = $config[ self::WIDGET_ID_KEY ] ?? null;

		if ( ! is_string( $widget_id ) || '' === $widget_id ) {
			return null;
		}

		$definition = ( $this->get_registry )()->get( $widget_id );

		if ( ! $definition ) {
			return Widget_Definition::is_site_namespace( $widget_id ) ? Site_Widgets_Pro_Features_Discovery::for_add_to_page() : null;
		}

		if ( ! empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] ) || Module::can_insert( $definition ) ) {
			return null;
		}

		return Site_Widgets_Pro_Features_Discovery::for_add_to_page();
	}

	/**
	 * @param array<string, array&> $config_id_index       Index of subtree refs; each placeholder is replaced, and its parts are added.
	 * @param array<string, array>  $placeholders          Configuration-id => its `element_config` entry.
	 * @param string[]              $referenced_config_ids Every configuration-id used as a key in the input maps.
	 *
	 * @return array{error: ?\WP_Error, warnings: Warnings_Bag}
	 */
	public function expand( array &$config_id_index, array $placeholders, array $referenced_config_ids ): array {
		$errors = [];
		$warnings = Warnings_Bag::make();
		$registry = ( $this->get_registry )();
		$repeated_parts = [];

		foreach ( $placeholders as $config_id => $config ) {
			$config_id = (string) $config_id;
			$definition = $this->find_definition( $registry, $config_id, $config, $errors );

			if ( ! $definition ) {
				continue;
			}

			$this->warn_ignored_keys( $config_id, $config, $warnings );

			$instance = $this->factory->create( $definition, $this->get_item_counts( $config_id, $config, $definition, $errors ) );
			Widget_Preset_Choice::apply( $instance, $config_id, $config, $definition, $errors, $warnings );
			Widget_Settings_Choice::apply( $instance, $config_id, $config, $definition, $errors, $warnings );

			$config_id_index[ $config_id ] = $instance;
			$repeated_parts[ $config_id ] = $this->get_repeaters_by_part( $definition );
			$this->index_parts( $config_id_index, $config_id, $repeated_parts[ $config_id ], $errors );
			$this->index_item_parts( $config_id_index, $config_id, $definition, $errors );
		}

		if ( ! empty( $errors ) ) {
			return [
				'error' => new \WP_Error( self::ERROR_CODE, implode( ' ', $errors ), [ 'status' => \WP_Http::BAD_REQUEST ] ),
				'warnings' => $warnings,
			];
		}

		$this->warn_unindexed_parts( $referenced_config_ids, $repeated_parts, $config_id_index, $warnings );

		return [
			'error' => null,
			'warnings' => $warnings,
		];
	}

	private function find_definition( Widgets_Definitions_Registry $registry, string $config_id, array $config, array &$errors ): ?array {
		$widget_id = $config[ self::WIDGET_ID_KEY ] ?? null;

		if ( ! is_string( $widget_id ) || '' === $widget_id ) {
			/* translators: 1: configuration-id, 2: element_config key */
			$errors[] = sprintf( __( '[%1$s] <e-widget> needs "%2$s" in element_config. Get widget ids from the elementor://composite-widgets resource.', 'elementor' ), $config_id, self::WIDGET_ID_KEY );
			return null;
		}

		$definition = $registry->get( $widget_id );

		if ( ! $definition ) {
			/* translators: 1: configuration-id, 2: widget id */
			$errors[] = sprintf( __( '[%1$s] Unknown widget "%2$s". Get widget ids from the elementor://composite-widgets resource.', 'elementor' ), $config_id, $widget_id );
			return null;
		}

		if ( ! empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] ) ) {
			/* translators: 1: configuration-id, 2: widget id */
			$errors[] = sprintf( __( '[%1$s] Widget "%2$s" is archived, so it can\'t be added to pages.', 'elementor' ), $config_id, $widget_id );
			return null;
		}

		return $definition;
	}

	public static function get_item_configuration_id( string $configuration_id, string $repeater_id, int $item_index ): string {
		return implode( self::PART_SEPARATOR, [ $configuration_id, $repeater_id, $item_index ] );
	}

	/**
	 * @return array<string, int> Repeater id => item count, from `element_config.<id>.items`, within each repeater's min and max.
	 */
	private function get_item_counts( string $config_id, array $config, array $definition, array &$errors ): array {
		$items = $config[ self::ITEMS_KEY ] ?? [];

		if ( ! is_array( $items ) ) {
			/* translators: 1: configuration-id, 2: element_config key */
			$errors[] = sprintf( __( '[%1$s] "%2$s" must map a repeater id to an item count, e.g. { "features": 3 }.', 'elementor' ), $config_id, self::ITEMS_KEY );
			return [];
		}

		$counts = [];

		foreach ( $items as $repeater_id => $count ) {
			$entry = Repeaters::find_entry( $definition, (string) $repeater_id );

			if ( ! $entry ) {
				/* translators: 1: configuration-id, 2: repeater id */
				$errors[] = sprintf( __( '[%1$s] Unknown repeater "%2$s". Read the widget\'s repeaters from the elementor://composite-widgets resource.', 'elementor' ), $config_id, $repeater_id );
				continue;
			}

			if ( ! $this->is_count_in_range( $count, $entry ) ) {
				$errors[] = $this->get_count_error( $config_id, $entry );
				continue;
			}

			$counts[ (string) $repeater_id ] = $count;
		}

		return $counts;
	}

	private function is_count_in_range( $count, array $entry ): bool {
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		return is_int( $count ) && $count >= ( $entry[ Repeaters::MIN_KEY ] ?? 0 ) && ( null === $max || $count <= $max );
	}

	private function get_count_error( string $config_id, array $entry ): string {
		$min = $entry[ Repeaters::MIN_KEY ] ?? 0;
		$max = $entry[ Repeaters::MAX_KEY ] ?? null;

		return null === $max
			/* translators: 1: configuration-id, 2: repeater id, 3: minimum item count */
			? sprintf( __( '[%1$s] items.%2$s must be a whole number of at least %3$d.', 'elementor' ), $config_id, $entry[ Repeaters::REPEATER_KEY ], $min )
			/* translators: 1: configuration-id, 2: repeater id, 3: minimum item count, 4: maximum item count */
			: sprintf( __( '[%1$s] items.%2$s must be a whole number from %3$d to %4$d.', 'elementor' ), $config_id, $entry[ Repeaters::REPEATER_KEY ], $min, $max );
	}

	/**
	 * @return array<string, string> Repeated part => its repeater id.
	 */
	private function get_repeaters_by_part( array $definition ): array {
		$repeaters_by_part = [];

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			foreach ( Repeaters::get_item_part_names( $definition, $entry ) as $part ) {
				$repeaters_by_part[ $part ] ??= $entry[ Repeaters::REPEATER_KEY ];
			}
		}

		return $repeaters_by_part;
	}

	/**
	 * A repeated part (one per repeater item) has no single element to configure, so it isn't indexed here; each item's
	 * parts are indexed by `index_item_parts()`.
	 *
	 * @param array<string, array&> $config_id_index
	 * @param string                $config_id
	 * @param array<string, string> $repeated_parts
	 * @param string[]              $errors
	 */
	private function index_parts( array &$config_id_index, string $config_id, array $repeated_parts, array &$errors ): void {
		Template_Parts::walk( $config_id_index[ $config_id ], function ( array &$element, string $part ) use ( &$config_id_index, $config_id, $repeated_parts, &$errors ) {
			if ( isset( $repeated_parts[ $part ] ) ) {
				return;
			}

			$this->index_element( $config_id_index, self::get_part_configuration_id( $config_id, $part ), $element, $errors );
		} );
	}

	/**
	 * Each item's parts are indexed as `<configuration-id>.<repeater id>.<n>.<part>`, `n` counting the items from 0.
	 *
	 * @param array<string, array&> $config_id_index
	 * @param string                $config_id
	 * @param array                 $definition
	 * @param string[]              $errors
	 */
	private function index_item_parts( array &$config_id_index, string $config_id, array $definition, array &$errors ): void {
		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			Template_Parts::walk( $config_id_index[ $config_id ], function ( array &$container, string $part ) use ( &$config_id_index, $config_id, $entry, &$errors ) {
				if ( $part !== $entry[ Repeaters::CONTAINER_KEY ] || ! is_array( $container['elements'] ?? null ) ) {
					return;
				}

				$item_index = 0;

				foreach ( array_keys( $container['elements'] ) as $child_key ) {
					if ( ( $container['elements'][ $child_key ][ Widget_Markers::PART_KEY ] ?? null ) !== $entry[ Repeaters::ITEM_KEY ] ) {
						continue;
					}

					$item_config_id = self::get_item_configuration_id( $config_id, $entry[ Repeaters::REPEATER_KEY ], $item_index++ );

					Template_Parts::walk( $container['elements'][ $child_key ], function ( array &$element, string $item_part ) use ( &$config_id_index, $item_config_id, &$errors ) {
						$this->index_element( $config_id_index, self::get_part_configuration_id( $item_config_id, $item_part ), $element, $errors );
					} );
				}
			} );
		}
	}

	/**
	 * @param array<string, array&> $config_id_index
	 * @param string                $part_config_id
	 * @param array                 $element
	 * @param string[]              $errors
	 */
	private function index_element( array &$config_id_index, string $part_config_id, array &$element, array &$errors ): void {
		if ( isset( $config_id_index[ $part_config_id ] ) ) {
			/* translators: %s: configuration-id */
			$errors[] = sprintf( __( '[%s] This configuration-id is also a widget part key. Rename the element.', 'elementor' ), $part_config_id );
			return;
		}

		$config_id_index[ $part_config_id ] = &$element;
	}

	private function warn_ignored_keys( string $config_id, array $config, Warnings_Bag $warnings ): void {
		foreach ( array_keys( $config ) as $key ) {
			if ( in_array( $key, self::CONFIG_KEYS, true ) ) {
				continue;
			}

			$warnings->add(
				self::KEY_IGNORED_WARNING,
				sprintf(
					/* translators: 1: ignored key, 2: example part configuration-id */
					__( '"%1$s" was ignored: an <e-widget> entry takes only widget_id, items, presets and settings. Configure each part under its own key, e.g. "%2$s".', 'elementor' ),
					$key,
					self::get_part_configuration_id( $config_id, 'part_name' )
				),
				$config_id
			);
		}
	}

	/**
	 * @param string[]                             $referenced_config_ids
	 * @param array<string, array<string, string>> $repeated_parts        Widget configuration-id => repeated part => repeater id.
	 * @param array<string, array&>                $config_id_index
	 * @param Warnings_Bag                         $warnings
	 */
	private function warn_unindexed_parts( array $referenced_config_ids, array $repeated_parts, array $config_id_index, Warnings_Bag $warnings ): void {
		foreach ( array_unique( $referenced_config_ids ) as $referenced_id ) {
			if ( isset( $config_id_index[ $referenced_id ] ) ) {
				continue;
			}

			foreach ( $repeated_parts as $widget_config_id => $widget_repeated_parts ) {
				$prefix = $widget_config_id . self::PART_SEPARATOR;

				if ( ! str_starts_with( $referenced_id, $prefix ) ) {
					continue;
				}

				$part = substr( $referenced_id, strlen( $prefix ) );
				$is_repeated = isset( $widget_repeated_parts[ $part ] );
				$warnings->add(
					$is_repeated ? self::PART_REPEATED_WARNING : self::PART_NOT_FOUND_WARNING,
					$is_repeated
						/* translators: 1: configuration-id, 2: example item part configuration-id */
						? sprintf( __( '"%1$s" is a repeated part (one per repeater item), so it was skipped. Configure each item\'s part as "%2$s".', 'elementor' ), $referenced_id, self::get_part_configuration_id( self::get_item_configuration_id( $widget_config_id, $widget_repeated_parts[ $part ], 0 ), $part ) )
						/* translators: 1: configuration-id, 2: widget configuration-id */
						: sprintf( __( '"%1$s" matches no part of widget "%2$s" and was ignored. Read the widget\'s parts from the elementor://composite-widgets resource.', 'elementor' ), $referenced_id, $widget_config_id ),
					$referenced_id
				);
				break;
			}
		}
	}
}
