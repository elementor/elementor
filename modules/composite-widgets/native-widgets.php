<?php

namespace Elementor\Modules\CompositeWidgets;

use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Render_Hooks;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Native widgets, Core's and those Elementor Pro adds through the filter, read from their classes, without building the registry: the frontend and the
 * migrations walker need a widget's settings schema, and building the registry validates every definition,
 * site widgets included. Each class has an `ID` constant, a static `definition()` and optionally `KEYWORDS`;
 * only the definition asked for is built.
 */
class Native_Widgets {
	/**
	 * @internal Not a public API yet.
	 */
	const NATIVE_WIDGETS_FILTER = 'elementor/composite-widgets/native-widgets';

	/** @var class-string[]|null */
	private ?array $classes;

	/** @var array<string, class-string>|null */
	private ?array $classes_by_id = null;

	/** @var array<string, array> */
	private array $definitions = [];

	/**
	 * @param class-string[]|null $classes Null for every native widget. They're read on first use: Core's module
	 *                                     is constructed before Pro can hook the filter.
	 */
	public static function make( ?array $classes = null ): self {
		return new self( $classes );
	}

	/**
	 * @param class-string[]|null $classes
	 */
	private function __construct( ?array $classes ) {
		$this->classes = $classes;
	}

	/**
	 * @return array<string, class-string>
	 */
	public function get_classes(): array {
		if ( null === $this->classes_by_id ) {
			$this->classes_by_id = self::index_by_id( $this->classes ?? self::get_native_classes() );
		}

		return $this->classes_by_id;
	}

	/**
	 * Core's classes come first, so the filter can't replace a Core widget.
	 */
	private static function get_native_classes(): array {
		$added_classes = apply_filters( self::NATIVE_WIDGETS_FILTER, [] );

		return array_merge(
			Module::CORE_DEFINITIONS,
			is_array( $added_classes ) ? array_filter( $added_classes, [ self::class, 'is_widget_class' ] ) : []
		);
	}

	private static function is_widget_class( $widget_class ): bool {
		return is_string( $widget_class )
			&& defined( $widget_class . '::ID' )
			&& is_callable( [ $widget_class, 'definition' ] );
	}

	private static function index_by_id( array $classes ): array {
		$classes_by_id = [];

		foreach ( $classes as $widget_class ) {
			$classes_by_id += [ $widget_class::ID => $widget_class ];
		}

		return $classes_by_id;
	}

	public function has( string $id ): bool {
		return isset( $this->get_classes()[ $id ] );
	}

	public function has_frontend_handlers( string $id ): bool {
		return $this->has( $id ) && self::is_frontend_handlers_class( $this->get_classes()[ $id ] );
	}

	public function register_frontend_handlers(): void {
		foreach ( $this->get_classes_with_frontend_handlers() as $widget_class ) {
			$widget_class::register_frontend_handlers();
		}
	}

	public function register_render_hooks(): void {
		foreach ( $this->get_classes() as $widget_class ) {
			if ( is_subclass_of( $widget_class, Has_Render_Hooks::class ) ) {
				$widget_class::register_render_hooks();
			}
		}
	}

	/**
	 * @return string[] Script handles a rendered copy of the widget needs.
	 */
	public function get_script_depends( string $id ): array {
		return $this->has_frontend_handlers( $id ) ? $this->get_classes()[ $id ]::get_script_depends() : [];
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
		return array_values( array_filter( $this->get_classes(), [ self::class, 'is_frontend_handlers_class' ] ) );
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

		$class = $this->get_classes()[ $id ];

		return defined( $class . '::KEYWORDS' ) ? $class::KEYWORDS : [];
	}

	/**
	 * Core minor version through which the panel "New" badge shows, the rule the atomic bases use for their
	 * NEW_ATOMIC_WIDGETS. Empty when the widget declares none.
	 */
	public function get_new_until_version( string $id ): string {
		if ( ! $this->has( $id ) ) {
			return '';
		}

		$class = $this->get_classes()[ $id ];

		return defined( $class . '::NEW_UNTIL_VERSION' ) ? $class::NEW_UNTIL_VERSION : '';
	}

	private function get_definition( string $id ): ?array {
		if ( ! $this->has( $id ) ) {
			return null;
		}

		if ( ! isset( $this->definitions[ $id ] ) ) {
			$this->definitions[ $id ] = $this->get_classes()[ $id ]::definition()->build();
		}

		return $this->definitions[ $id ];
	}
}
