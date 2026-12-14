<?php

namespace Elementor\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Core's widgets read from their classes, without building the registry: the frontend and the
 * migrations walker need a widget's settings schema, and building the registry validates every definition,
 * site widgets included. Each class has an `ID` constant, a static `definition()` and optionally `KEYWORDS`;
 * only the definition asked for is built.
 */
class Core_Widgets {
	/** @var array<string, class-string> */
	private array $classes_by_id = [];

	/** @var array<string, array> */
	private array $definitions = [];

	/**
	 * @param class-string[] $classes
	 */
	public static function make( array $classes = Module::CORE_DEFINITIONS ): self {
		return new self( $classes );
	}

	/**
	 * @param class-string[] $classes
	 */
	private function __construct( array $classes ) {
		foreach ( $classes as $class ) {
			$this->classes_by_id[ $class::ID ] = $class;
		}
	}

	public function has( string $id ): bool {
		return isset( $this->classes_by_id[ $id ] );
	}

	public function has_frontend_handlers( string $id ): bool {
		return $this->has( $id ) && self::is_frontend_handlers_class( $this->classes_by_id[ $id ] );
	}

	public function register_frontend_handlers(): void {
		foreach ( $this->get_classes_with_frontend_handlers() as $widget_class ) {
			$widget_class::register_frontend_handlers();
		}
	}

	/**
	 * @return string[] Script handles a rendered copy of the widget needs.
	 */
	public function get_script_depends( string $id ): array {
		return $this->has_frontend_handlers( $id ) ? $this->classes_by_id[ $id ]::get_script_depends() : [];
	}

	/**
	 * @return string[]
	 */
	public function get_all_script_depends(): array {
		return array_merge(
			[],
			...array_map( fn ( string $widget_class ) => $widget_class::get_script_depends(), $this->get_classes_with_frontend_handlers() )
		);
	}

	/**
	 * @return class-string<Has_Frontend_Handlers>[]
	 */
	private function get_classes_with_frontend_handlers(): array {
		return array_values( array_filter( $this->classes_by_id, [ self::class, 'is_frontend_handlers_class' ] ) );
	}

	private static function is_frontend_handlers_class( string $widget_class ): bool {
		return is_subclass_of( $widget_class, Has_Frontend_Handlers::class );
	}

	/**
	 * @return array<string, \Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type> Empty when the widget has no settings.
	 */
	public function get_settings_schema( string $id ): array {
		$definition = $this->get_definition( $id );

		return $definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [];
	}

	/**
	 * Panel search terms. Not part of the definition: only built-in widgets have them.
	 *
	 * @return string[]
	 */
	public function get_keywords( string $id ): array {
		if ( ! $this->has( $id ) ) {
			return [];
		}

		$class = $this->classes_by_id[ $id ];

		return defined( $class . '::KEYWORDS' ) ? $class::KEYWORDS : [];
	}

	private function get_definition( string $id ): ?array {
		if ( ! $this->has( $id ) ) {
			return null;
		}

		if ( ! isset( $this->definitions[ $id ] ) ) {
			$this->definitions[ $id ] = $this->classes_by_id[ $id ]::definition()->build();
		}

		return $this->definitions[ $id ];
	}
}
