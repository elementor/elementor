<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\Interactions\Presets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Only a frontend handler fires a widget's events, so a widget without one can't declare them.
 */
class Events_Rules {
	const EVENT_KEYS = [
		Widget_Definition::EVENT_NAME_KEY,
		Widget_Definition::EVENT_PART_KEY,
		Widget_Definition::EVENT_LABEL_KEY,
	];

	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	/**
	 * @param array        $definition
	 * @param string[]     $part_names
	 * @param Parse_Errors $errors
	 */
	public function validate( array $definition, array $part_names, Parse_Errors $errors ): void {
		if ( ! array_key_exists( Widget_Definition::EVENTS_KEY, $definition ) ) {
			return;
		}

		$path = Widget_Definition::EVENTS_KEY;
		$events = $definition[ Widget_Definition::EVENTS_KEY ];

		if ( ! $this->supports_events( $definition ) ) {
			$errors->add( $path, Definition_Error_Codes::EVENTS_UNSUPPORTED );
			return;
		}

		if ( ! is_array( $events ) ) {
			$errors->add( $path, Definition_Error_Codes::EVENT_INVALID );
			return;
		}

		$used_names = [];

		foreach ( $events as $index => $event ) {
			$event_path = "{$path}.{$index}";

			if ( ! is_array( $event ) ) {
				$errors->add( $event_path, Definition_Error_Codes::EVENT_INVALID );
				continue;
			}

			Unknown_Keys::validate( $event, self::EVENT_KEYS, $event_path, $errors );

			$name = $event[ Widget_Definition::EVENT_NAME_KEY ] ?? null;
			$label = $event[ Widget_Definition::EVENT_LABEL_KEY ] ?? null;

			if ( ! $this->is_event_name( $name ) || in_array( $name, $used_names, true ) ) {
				$errors->add( $event_path . '.' . Widget_Definition::EVENT_NAME_KEY, Definition_Error_Codes::EVENT_INVALID );
			}

			if ( ! in_array( $event[ Widget_Definition::EVENT_PART_KEY ] ?? null, $part_names, true ) ) {
				$errors->add( $event_path . '.' . Widget_Definition::EVENT_PART_KEY, Definition_Error_Codes::EVENT_INVALID );
			}

			if ( ! is_string( $label ) || '' === $label ) {
				$errors->add( $event_path . '.' . Widget_Definition::EVENT_LABEL_KEY, Definition_Error_Codes::EVENT_INVALID );
			}

			$used_names[] = $name;
		}
	}

	private function supports_events( array $definition ): bool {
		return Widget_Definition::SOURCE_CODE === $definition['source']
			&& $this->native_widgets->has_frontend_handlers( $definition['id'] );
	}

	private function is_event_name( $name ): bool {
		return is_string( $name ) && 1 === preg_match( Presets::EVENT_NAME_PATTERN, $name );
	}
}
