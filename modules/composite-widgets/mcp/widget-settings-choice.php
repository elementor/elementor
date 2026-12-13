<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Prop_Sensitivity;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * `element_config.<id>.settings` (setting key => plain value) on an `<e-widget>`: resolved against the widget's
 * settings schema like element settings, and stored on the root's `widget.config`. Unknown keys and values that
 * don't resolve are skipped with a warning, and those settings keep their defaults.
 */
class Widget_Settings_Choice {
	const SETTINGS_KEY = 'settings';
	const SETTING_NOT_FOUND_WARNING = 'widget_setting_not_found';
	const SETTING_INVALID_WARNING = 'widget_setting_invalid';

	/**
	 * @param array                      $instance        The widget root, as `Widget_Instance_Factory::create()` returns it.
	 * @param string                     $config_id
	 * @param array                      $config          The widget's `element_config` entry.
	 * @param array                      $definition
	 * @param string[]                   $errors
	 * @param Warnings_Bag               $warnings
	 * @param Plain_Values_Resolver|null $plain_resolver
	 */
	public static function apply( array &$instance, string $config_id, array $config, array $definition, array &$errors, Warnings_Bag $warnings, ?Plain_Values_Resolver $plain_resolver = null ): void {
		if ( ! array_key_exists( self::SETTINGS_KEY, $config ) ) {
			return;
		}

		$requested = $config[ self::SETTINGS_KEY ];

		if ( ! is_array( $requested ) ) {
			/* translators: 1: configuration-id, 2: element_config key */
			$errors[] = sprintf( __( '[%1$s] "%2$s" must map a setting key to a value, e.g. { "duration": 3 }.', 'elementor' ), $config_id, self::SETTINGS_KEY );
			return;
		}

		// Sensitive settings (e.g. API keys) are hidden from agents, so they are treated as unknown settings.
		$schema = array_filter(
			$definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [],
			fn ( $prop_type ) => ! Prop_Sensitivity::is_sensitive( $prop_type )
		);
		$plain_resolver ??= Atomic_Widgets_Module::instance()->get_settings_plain_values_resolver();
		$resolved = [];

		foreach ( $requested as $key => $value ) {
			$prop_type = $schema[ $key ] ?? null;

			if ( ! $prop_type instanceof Prop_Type ) {
				self::warn( self::SETTING_NOT_FOUND_WARNING, (string) $key, array_keys( $schema ), $config_id, $warnings );
				continue;
			}

			$resolved_value = $plain_resolver->resolve( $value, $prop_type );

			if ( null === $resolved_value || ! Props_Parser::make( [ $key => $prop_type ] )->validate( [ $key => $resolved_value ] )->is_valid() ) {
				self::warn( self::SETTING_INVALID_WARNING, (string) $key, array_keys( $schema ), $config_id, $warnings );
				continue;
			}

			$resolved[ $key ] = $resolved_value;
		}

		if ( ! empty( $resolved ) ) {
			$instance[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = $resolved;
		}
	}

	/**
	 * @param string       $code
	 * @param string       $key
	 * @param string[]     $setting_keys
	 * @param string       $config_id
	 * @param Warnings_Bag $warnings
	 */
	private static function warn( string $code, string $key, array $setting_keys, string $config_id, Warnings_Bag $warnings ): void {
		$keys = empty( $setting_keys ) ? __( 'none', 'elementor' ) : implode( ', ', $setting_keys );

		$message = self::SETTING_NOT_FOUND_WARNING === $code
			/* translators: 1: setting key, 2: list of setting keys */
			? sprintf( __( 'Setting "%1$s" doesn\'t exist on this widget, so it was ignored. Its settings: %2$s.', 'elementor' ), $key, $keys )
			/* translators: 1: setting key */
			: sprintf( __( 'Setting "%1$s" has a value that doesn\'t match its schema, so it keeps its default. Read the widget\'s settings from the elementor://composite-widgets resource.', 'elementor' ), $key );

		$warnings->add( $code, $message, $config_id );
	}
}
