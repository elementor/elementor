<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Controls\Base\Atomic_Control_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Core_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Settings are accepted on Core widgets only: saving, rendering and migrating a copy's values read the
 * schema from the widget's class (`Core_Widgets`), and site and third-party definitions have no such class.
 * Site widgets need a JSON to `Prop_Type` factory first (ED-26749).
 */
class Settings_Rules {
	const SETTINGS_KEYS = [ Widget_Definition::SETTINGS_SCHEMA_KEY, Widget_Definition::SETTINGS_CONTROLS_KEY ];

	/**
	 * Roots whose template prints the values as `data-e-settings` and has no `data-e-settings` of its own.
	 */
	const ROOT_TYPES = [ 'e-flexbox', 'e-div-block' ];

	private Core_Widgets $core_widgets;

	public function __construct( Core_Widgets $core_widgets ) {
		$this->core_widgets = $core_widgets;
	}

	/**
	 * @return string[] The declared setting keys, for the General targets.
	 */
	public function validate( array $definition, Parse_Errors $errors ): array {
		if ( ! array_key_exists( Widget_Definition::SETTINGS_KEY, $definition ) ) {
			return [];
		}

		$path = Widget_Definition::SETTINGS_KEY;
		$settings = $definition[ Widget_Definition::SETTINGS_KEY ];

		if ( ! $this->supports_settings( $definition ) ) {
			$errors->add( $path, Definition_Error_Codes::SETTINGS_UNSUPPORTED );
			return [];
		}

		if ( ! in_array( $this->get_root_type( $definition ), self::ROOT_TYPES, true ) ) {
			$errors->add( $path, Definition_Error_Codes::SETTINGS_ROOT_INVALID );
			return [];
		}

		$schema = is_array( $settings ) ? ( $settings[ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? null ) : null;
		$controls = is_array( $settings ) ? ( $settings[ Widget_Definition::SETTINGS_CONTROLS_KEY ] ?? null ) : null;

		if ( ! is_array( $schema ) || ! is_array( $controls ) ) {
			$errors->add( $path, Definition_Error_Codes::DEFINITION_INVALID );
			return [];
		}

		Unknown_Keys::validate( $settings, self::SETTINGS_KEYS, $path, $errors );

		$keys = $this->validate_schema( $schema, $path . '.' . Widget_Definition::SETTINGS_SCHEMA_KEY, $errors );
		$this->validate_controls( $controls, $keys, $path, $errors );

		return $keys;
	}

	/**
	 * The source check keeps a site definition that reuses a Core widget id out.
	 */
	private function supports_settings( array $definition ): bool {
		return Widget_Definition::SOURCE_CODE === ( $definition['source'] ?? null )
			&& $this->core_widgets->has( $definition['id'] );
	}

	private function get_root_type( array $definition ): ?string {
		$root = $definition['template'];

		return $root['widgetType'] ?? $root['elType'] ?? null;
	}

	/**
	 * @return string[]
	 */
	private function validate_schema( array $schema, string $path, Parse_Errors $errors ): array {
		$keys = [];

		foreach ( $schema as $key => $prop_type ) {
			if ( ! is_string( $key ) || ! preg_match( Widget_Markers::PART_PATTERN, $key ) ) {
				$errors->add( "{$path}.{$key}", Definition_Error_Codes::SETTING_KEY_INVALID );
				continue;
			}

			if ( ! $prop_type instanceof Prop_Type ) {
				$errors->add( "{$path}.{$key}", Definition_Error_Codes::SETTING_INVALID );
				continue;
			}

			if ( ! Props_Parser::make( [ $key => $prop_type ] )->validate( [] )->is_valid() ) {
				$errors->add( "{$path}.{$key}", Definition_Error_Codes::SETTING_DEFAULT_INVALID );
				continue;
			}

			$keys[] = $key;
		}

		return $keys;
	}

	/**
	 * Every setting has exactly one control, bound to it.
	 */
	private function validate_controls( array $controls, array $keys, string $path, Parse_Errors $errors ): void {
		$controls_path = $path . '.' . Widget_Definition::SETTINGS_CONTROLS_KEY;
		$bound_keys = [];

		foreach ( $controls as $index => $control ) {
			$bind = $control instanceof Atomic_Control_Base ? $control->get_bind() : null;

			if ( ! in_array( $bind, $keys, true ) || isset( $bound_keys[ $bind ] ) ) {
				$errors->add( "{$controls_path}.{$index}", Definition_Error_Codes::SETTING_CONTROL_INVALID );
				continue;
			}

			$bound_keys[ $bind ] = true;
		}

		foreach ( array_diff( $keys, array_keys( $bound_keys ) ) as $key ) {
			$errors->add( $path . '.' . Widget_Definition::SETTINGS_SCHEMA_KEY . ".{$key}", Definition_Error_Codes::SETTING_CONTROL_INVALID );
		}
	}
}
