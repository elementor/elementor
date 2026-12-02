<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Prints every registered definition's widget styles once, like the base styles of element types: after the
 * default tag styles (15) and before global classes (20), so a global class or a local style on a part wins.
 */
class Widget_Styles_Registrar {
	const STYLES_KEY = 'widget';
	const REGISTER_PRIORITY = 17;

	/**
	 * Fired by a definitions provider when its definitions change, for example Elementor Pro when a site widget is saved.
	 */
	const DEFINITIONS_CHANGED_ACTION = 'elementor/composite-widgets/definitions/changed';

	/**
	 * Fallbacks for providers that don't add to the definitions revision.
	 */
	const INVALIDATE_ACTIONS = [
		'elementor/core/files/clear_cache',
		self::DEFINITIONS_CHANGED_ACTION,
		'activated_plugin',
		'deactivated_plugin',
		'upgrader_process_complete',
	];

	private Compiled_Definitions_Cache $definitions_cache;

	public function __construct( Compiled_Definitions_Cache $definitions_cache ) {
		$this->definitions_cache = $definitions_cache;
	}

	public function register_hooks(): void {
		add_action(
			'elementor/atomic-widgets/styles/register',
			fn( Atomic_Styles_Manager $styles_manager ) => $this->register_styles( $styles_manager ),
			self::REGISTER_PRIORITY,
			1
		);

		foreach ( self::INVALIDATE_ACTIONS as $hook ) {
			add_action( $hook, fn() => $this->invalidate_cache() );
		}
	}

	public function get_styles(): array {
		$styles = [];

		foreach ( $this->definitions_cache->get() as $definition ) {
			$styles = array_merge( $styles, Widget_Style_Definitions::build( $definition ) );
		}

		return $styles;
	}

	/**
	 * Copies render their classes from the current definitions, so the styles file is rebuilt as soon as the
	 * definitions revision moves, instead of waiting for a cache clear.
	 */
	private function register_styles( Atomic_Styles_Manager $styles_manager ): void {
		if ( $this->definitions_cache->has_styles_revision_changed() ) {
			$this->clear_styles();
		}

		$styles_manager->register( [ self::STYLES_KEY ], fn() => $this->get_styles() );
	}

	private function invalidate_cache(): void {
		$this->definitions_cache->clear();
		$this->clear_styles();
	}

	private function clear_styles(): void {
		do_action( 'elementor/atomic-widgets/styles/clear', [ self::STYLES_KEY ] );
	}
}
