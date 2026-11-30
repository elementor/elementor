<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;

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

	/** @var callable(): Widgets_Definitions_Registry */
	private $get_registry;

	public function __construct( callable $get_registry ) {
		$this->get_registry = $get_registry;
	}

	public function register_hooks(): void {
		add_action(
			'elementor/atomic-widgets/styles/register',
			fn( Atomic_Styles_Manager $styles_manager ) => $styles_manager->register( [ self::STYLES_KEY ], fn() => $this->get_styles() ),
			self::REGISTER_PRIORITY,
			1
		);

		foreach ( [ 'elementor/core/files/clear_cache', self::DEFINITIONS_CHANGED_ACTION, 'activated_plugin', 'deactivated_plugin', 'upgrader_process_complete' ] as $hook ) {
			add_action( $hook, fn() => $this->invalidate_cache() );
		}
	}

	public function get_styles(): array {
		$styles = [];

		foreach ( ( $this->get_registry )()->all() as $definition ) {
			$styles = array_merge( $styles, Widget_Style_Definitions::build( $definition ) );
		}

		return $styles;
	}

	private function invalidate_cache(): void {
		do_action( 'elementor/atomic-widgets/styles/clear', [ self::STYLES_KEY ] );
	}
}
