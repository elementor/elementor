<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Part_Index;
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
	const NOT_INSERTABLE_WARNING = 'widget_not_insertable';
	const NOT_INSERTABLE_ERROR_CODE = 'elementor_widget_not_insertable';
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
		return Widget_Part_Index::get_part_key( $configuration_id, $part );
	}

	/**
	 * A Pro features discovery error when this site widget instance can't be added: its provider is missing, or
	 * doesn't let it be inserted. The composition skips it and builds the rest.
	 * Unknown and archived ids are left to `expand()`, which reports them as invalid.
	 */
	public function get_unavailable_error( array $config ): ?\WP_Error {
		$widget_id = $this->get_widget_id( $config );

		if ( null === $widget_id ) {
			return null;
		}

		$definition = ( $this->get_registry )()->get( $widget_id );

		if ( ! $definition ) {
			return Widget_Definition::is_site_group( $widget_id ) ? Site_Widgets_Pro_Features_Discovery::for_add_to_page() : null;
		}

		return $this->is_refused( $definition ) && $this->is_site_source( $definition )
			? Site_Widgets_Pro_Features_Discovery::for_add_to_page()
			: null;
	}

	/**
	 * A code widget its provider doesn't let be inserted is skipped with a warning, not a Pro features discovery
	 * error: Pro can't unlock it.
	 */
	public function get_skip_warning( array $config ): ?string {
		$widget_id = $this->get_widget_id( $config );
		$definition = null === $widget_id ? null : ( $this->get_registry )()->get( $widget_id );

		if ( ! $definition || ! $this->is_refused( $definition ) || $this->is_site_source( $definition ) ) {
			return null;
		}

		/* translators: %s: widget id */
		return sprintf( __( 'Widget "%s" can\'t be added to pages, so it was skipped.', 'elementor' ), $widget_id );
	}

	private function get_widget_id( array $config ): ?string {
		$widget_id = $config[ self::WIDGET_ID_KEY ] ?? null;

		return is_string( $widget_id ) && '' !== $widget_id ? $widget_id : null;
	}

	private function is_refused( array $definition ): bool {
		return empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] ) && ! Module::can_insert( $definition );
	}

	private function is_site_source( array $definition ): bool {
		return Widget_Definition::SOURCE_SITE === ( $definition['source'] ?? null );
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
			$repeated_parts[ $config_id ] = Widget_Part_Index::get_repeaters_by_part( $definition );

			foreach ( Widget_Part_Index::add( $config_id_index, $config_id_index[ $config_id ], $definition, $config_id ) as $taken_key ) {
				/* translators: %s: configuration-id */
				$errors[] = sprintf( __( '[%s] This configuration-id is also a widget part key. Rename the element.', 'elementor' ), $taken_key );
			}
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
		return Widget_Part_Index::get_item_key( $configuration_id, $repeater_id, $item_index );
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

			if ( isset( $entry[ Repeaters::FOLLOWS_KEY ] ) ) {
				/* translators: 1: configuration-id, 2: repeater id, 3: id of the repeater it follows */
				$errors[] = sprintf( __( '[%1$s] Repeater "%2$s" follows "%3$s": set items.%3$s, which sets both.', 'elementor' ), $config_id, $repeater_id, $entry[ Repeaters::FOLLOWS_KEY ] );
				continue;
			}

			if ( ! $this->is_count_in_range( $count, $entry ) ) {
				$errors[] = $this->get_count_error( $config_id, $entry );
				continue;
			}

			foreach ( Repeaters::get_group( $definition, $entry ) as $member ) {
				$counts[ $member[ Repeaters::REPEATER_KEY ] ] = $count;
			}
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
