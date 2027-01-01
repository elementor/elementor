<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Core\Files\Base as Files_Base;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Prints the widget styles of each widget the rendered posts use, one style key (and file) per widget shared across
 * pages, like the base styles of element types: after the default tag styles (15) and before global classes (20), so a
 * global class or a local style on a part wins.
 */
class Widget_Styles_Registrar {
	const STYLES_KEY = 'widget';
	const REGISTER_PRIORITY = 17;

	/**
	 * Fired by a definitions provider when its definitions change, for example Elementor Pro when a site widget is saved.
	 */
	const DEFINITIONS_CHANGED_ACTION = 'elementor/composite-widgets/definitions/changed';

	/**
	 * Rare events that may change every widget's CSS (the styles renderer, the breakpoints, the providers).
	 */
	const CLEAR_ALL_ACTIONS = [
		'activated_plugin',
		'deactivated_plugin',
		'upgrader_process_complete',
	];

	private Compiled_Definitions_Cache $definitions_cache;

	private Post_Widget_Ids $post_widget_ids;

	public function __construct( Compiled_Definitions_Cache $definitions_cache, Post_Widget_Ids $post_widget_ids ) {
		$this->definitions_cache = $definitions_cache;
		$this->post_widget_ids = $post_widget_ids;
	}

	public function register_hooks(): void {
		add_action(
			'elementor/atomic-widgets/styles/register',
			fn( Atomic_Styles_Manager $styles_manager, array $post_ids ) => $this->register_styles( $styles_manager, $post_ids ),
			self::REGISTER_PRIORITY,
			2
		);

		add_action( self::DEFINITIONS_CHANGED_ACTION, fn() => $this->definitions_cache->mark_stale() );
		add_action( Compiled_Definitions_Cache::STYLES_RESET_ACTION, fn() => $this->clear_widgets_styles_files() );
		add_action( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION, fn( array $widget_ids ) => $this->clear_widgets_styles( $widget_ids ) );

		add_action(
			'elementor/core/files/clear_cache',
			fn() => Files_Base::is_optimized_css_files_active() ? $this->invalidate_all() : $this->clear_all()
		);

		foreach ( self::CLEAR_ALL_ACTIONS as $hook ) {
			add_action( $hook, fn() => $this->clear_all() );
		}
	}

	public static function get_styles_path( string $widget_id ): array {
		return [ self::STYLES_KEY, Widget_Style_Class_Names::get_widget_slug( $widget_id ) ];
	}

	/**
	 * A page without copies registers nothing, so it doesn't read the compiled definitions either.
	 */
	private function register_styles( Atomic_Styles_Manager $styles_manager, array $post_ids ): void {
		$widget_ids = $this->post_widget_ids->get_for_posts( $post_ids );

		if ( empty( $widget_ids ) ) {
			return;
		}

		$definitions = $this->definitions_cache->get();

		foreach ( $widget_ids as $widget_id ) {
			$definition = $definitions[ $widget_id ] ?? null;

			if ( ! $definition ) {
				continue;
			}

			$styles_manager->register(
				self::get_styles_path( $widget_id ),
				fn() => Widget_Style_Definitions::build( $definition )
			);
		}
	}

	private function clear_widgets_styles( array $widget_ids ): void {
		foreach ( $widget_ids as $widget_id ) {
			do_action( 'elementor/atomic-widgets/styles/clear', self::get_styles_path( $widget_id ) );
		}
	}

	private function clear_all(): void {
		$this->definitions_cache->clear();
		$this->clear_widgets_styles_files();
	}

	private function invalidate_all(): void {
		$this->definitions_cache->clear();

		do_action( 'elementor/atomic-widgets/styles/invalidate', [ self::STYLES_KEY ] );
	}

	private function clear_widgets_styles_files(): void {
		do_action( 'elementor/atomic-widgets/styles/clear', [ self::STYLES_KEY ] );
	}
}
