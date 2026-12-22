<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Fields_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\GlobalClasses\Utils\Atomic_Elements_Utils;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Context_Helper;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The agent's view of a definition: its parts, the `general` fields with the prop types each target accepts, its
 * repeaters, its presets and its widget settings. A field's full schema is left out: it belongs to the element type and
 * `elementor/get-widget-schemas` returns it once, where repeating it per field made up most of the resource.
 */
class Widget_Schema_Builder {
	public static function build( array $definition ): array {
		$parts = self::describe_parts( $definition );

		$schema = [
			'id' => $definition['id'],
			'title' => $definition['title'] ?? $definition['id'],
			'source' => $definition['source'],
			'version' => $definition['version'],
			'archived' => ! empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] ),
			'stage' => Widgets_Definitions_Registry::get_stage( $definition ),
			'insertable' => Module::can_insert( $definition ),
			'parts' => $parts,
			'fields' => self::build_fields( $definition['general'] ?? [], $parts ),
			'repeaters' => self::build_repeaters( $definition, $parts ),
			'presets' => self::build_presets( $definition ),
			'settings' => self::build_settings( $definition ),
		];

		if ( isset( $definition['description'] ) && is_string( $definition['description'] ) ) {
			$schema['description'] = $definition['description'];
		}

		return $schema;
	}

	/**
	 * Option styles are left out: an agent picks an option by id and label, and reads a copy's styles from the page structure.
	 */
	private static function build_presets( array $definition ): array {
		return array_values( array_map(
			fn ( array $preset ) => [
				'id' => $preset['id'],
				'label' => $preset['label'] ?? $preset['id'],
				'default' => $preset['default'],
				'options' => array_values( array_map(
					fn ( array $option ) => [
						'id' => $option['id'],
						'label' => $option['label'] ?? $option['id'],
					],
					$preset['options']
				) ),
			],
			Preset_Values::get_presets( $definition )
		) );
	}

	/**
	 * Widget-level settings, set at insertion in `element_config.x.settings`, with the plain JSON schema of each.
	 */
	private static function build_settings( array $definition ): array {
		$settings = $definition[ Widget_Definition::SETTINGS_KEY ] ?? [];
		$schema = $settings[ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [];
		$labels = [];

		foreach ( $settings[ Widget_Definition::SETTINGS_CONTROLS_KEY ] ?? [] as $control ) {
			$serialized = $control instanceof \JsonSerializable ? $control->jsonSerialize() : [];
			$labels[ $serialized['value']['bind'] ?? '' ] = $serialized['value']['label'] ?? null;
		}

		$built = [];

		foreach ( $schema as $key => $prop_type ) {
			$published_schema = $prop_type instanceof Prop_Type
				? Widget_Context_Helper::build_published_property_schema( $key, $prop_type, $definition['id'] )
				: null;

			if ( null === $published_schema ) {
				continue;
			}

			$built[] = [
				'key' => $key,
				'label' => $labels[ $key ] ?? $key,
				'schema' => $published_schema,
			];
		}

		return $built;
	}

	/**
	 * A repeater whose template list is empty has its item's parts in its prototype only.
	 */
	private static function describe_parts( array $definition ): array {
		$repeated_names = Repeaters::get_repeated_part_names( $definition );
		$parts = Template_Parts::describe( $definition['template'], $repeated_names );

		foreach ( Repeaters::get_entries( $definition ) as $entry ) {
			$prototype = Repeaters::get_prototype( $definition, $entry );

			if ( null !== $prototype ) {
				$parts += Template_Parts::describe( $prototype, $repeated_names );
			}
		}

		return $parts;
	}

	private static function build_fields( array $general, array $parts ): array {
		$fields = [];

		foreach ( $general as $section ) {
			if ( ! isset( $section['section'], $section['fields'] ) || ! is_array( $section['fields'] ) ) {
				continue;
			}

			foreach ( $section['fields'] as $entry ) {
				$group_fields = isset( $entry['target'] ) ? [ $entry ] : ( $entry['fields'] ?? [] );

				foreach ( $group_fields as $field ) {
					if ( Fields_Rules::is_setting_target( $field['target'] ?? null ) ) {
						continue;
					}

					$fields[] = array_merge( [ 'section' => $section['section'] ], self::build_field( $field, $parts ) );
				}
			}
		}

		return $fields;
	}

	private static function build_repeaters( array $definition, array $parts ): array {
		return array_values( array_map(
			fn ( array $entry ) => [
				'id' => $entry[ Repeaters::REPEATER_KEY ],
				'label' => $entry['label'],
				'item' => $entry[ Repeaters::ITEM_KEY ],
				'container' => $entry[ Repeaters::CONTAINER_KEY ],
				'min' => $entry[ Repeaters::MIN_KEY ] ?? 0,
				'max' => $entry[ Repeaters::MAX_KEY ] ?? null,
				'item_fields' => self::build_repeater_fields( $entry['item_fields'] ?? [], $parts ),
				'list_fields' => self::build_repeater_fields( $entry['list_fields'] ?? [], $parts ),
			],
			Repeaters::get_entries( $definition )
		) );
	}

	private static function build_repeater_fields( array $fields, array $parts ): array {
		return array_map( fn ( array $field ) => self::build_field( $field, $parts ), $fields );
	}

	private static function build_field( array $field, array $parts ): array {
		$target = $field['target'];

		return [
			'label' => $field['label'],
			'target' => [
				'part' => $target['part'],
				'prop' => $target['prop'],
			],
			'prop_types' => self::get_prop_type_keys( $parts[ $target['part'] ]['type'] ?? null, $target['prop'] ),
		];
	}

	/**
	 * @return string[] Empty when the prop doesn't exist or can't be set by an agent.
	 */
	private static function get_prop_type_keys( ?string $element_type, string $prop ): array {
		$element = $element_type ? Atomic_Elements_Utils::get_element_instance( $element_type ) : null;

		if ( ! $element || ! method_exists( $element, 'get_props_schema' ) ) {
			return [];
		}

		$prop_type = $element::get_props_schema()[ $prop ] ?? null;

		if ( ! $prop_type instanceof Prop_Type || ! Widget_Context_Helper::is_prop_key_configurable( $prop, $prop_type ) ) {
			return [];
		}

		return $prop_type instanceof Union_Prop_Type ? array_keys( $prop_type->get_prop_types() ) : [ $prop_type::get_key() ];
	}
}
