<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\PropsResolver\Render_Props_Resolver;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The class states a copy's repeated parts start in. The editor's `getInitialStateClasses()` follows the same rule.
 */
class Initial_States {
	const FIRST_POSITION = 1;

	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	/**
	 * @param array                 $definition
	 * @param array                 $widget_marker
	 * @param array<string, string> $parts Part names by element id, in document order.
	 *
	 * @return array<string, string[]> Element id => state classes.
	 */
	public function get_classes( array $definition, array $widget_marker, array $parts ): array {
		$classes = [];

		foreach ( $definition[ Widget_Definition::INITIAL_STATES_KEY ] ?? [] as $initial_state ) {
			$item_ids = array_keys( $parts, $initial_state[ Widget_Definition::INITIAL_STATE_PART_KEY ], true );

			if ( empty( $item_ids ) ) {
				continue;
			}

			$position = $this->get_position( $widget_marker, $initial_state[ Widget_Definition::INITIAL_STATE_SETTING_KEY ] );
			$nearest_position = max( self::FIRST_POSITION, min( $position, count( $item_ids ) ) );
			$item_id = $item_ids[ $nearest_position - self::FIRST_POSITION ];

			$classes[ $item_id ][] = $initial_state[ Widget_Definition::INITIAL_STATE_STATE_KEY ];
		}

		return $classes;
	}

	private function get_position( array $widget_marker, string $setting ): int {
		$schema = array_intersect_key(
			$this->native_widgets->get_settings_schema( $widget_marker['id'] ),
			[ $setting => true ]
		);
		$settings = Render_Props_Resolver::for_settings()->resolve( $schema, $widget_marker[ Widget_Markers::CONFIG_KEY ] ?? [] );
		$position = $settings[ $setting ] ?? null;

		return is_numeric( $position ) ? (int) $position : self::FIRST_POSITION;
	}
}
