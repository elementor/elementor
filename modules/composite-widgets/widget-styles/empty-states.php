<?php

namespace Elementor\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Adds `e--empty` to a part whose text prop renders empty, for the parts a definition lists in `empty_states`. It reads
 * the resolved settings, so a dynamic tag that resolves to nothing counts as empty too.
 */
class Empty_States {
	const FILTER = 'elementor/atomic-widgets/render/settings';

	/** @var callable(): array<string, array> Definitions by id. */
	private $get_definitions;

	private Rendered_Widget_Parts $rendered_parts;

	public function __construct( callable $get_definitions, Rendered_Widget_Parts $rendered_parts ) {
		$this->get_definitions = $get_definitions;
		$this->rendered_parts = $rendered_parts;
	}

	public function register_hooks(): void {
		add_filter( self::FILTER, fn ( $settings, $element ) => $this->add_empty_state( $settings, $element ), 10, 2 );
	}

	private function add_empty_state( $settings, $element ) {
		if ( ! is_array( $settings ) || ! $element instanceof Element_Base ) {
			return $settings;
		}

		$found = $this->rendered_parts->find( $element->get_id() );
		$definition = $found ? ( ( $this->get_definitions )()[ $found['widget_id'] ] ?? null ) : null;
		$prop = $definition ? self::get_prop( $definition, $found['part'] ) : null;

		if ( ! $prop || ! self::is_empty_text( $settings[ $prop ] ?? null ) ) {
			return $settings;
		}

		$classes = is_array( $settings['classes'] ?? null ) ? $settings['classes'] : [];
		$settings['classes'] = array_values( array_unique( [ ...$classes, Style_States::EMPTY ] ) );

		return $settings;
	}

	private static function get_prop( array $definition, string $part ): ?string {
		foreach ( $definition[ Widget_Definition::EMPTY_STATES_KEY ] ?? [] as $empty_state ) {
			if ( ( $empty_state[ Widget_Definition::EMPTY_STATE_PART_KEY ] ?? null ) === $part ) {
				return $empty_state[ Widget_Definition::EMPTY_STATE_PROP_KEY ] ?? null;
			}
		}

		return null;
	}

	/**
	 * Empty once tags and entities are gone and the white space, no-break spaces included, is trimmed. A value that
	 * isn't text, like a link object, isn't empty.
	 *
	 * @param mixed $value The resolved prop value.
	 */
	public static function is_empty_text( $value ): bool {
		if ( null === $value ) {
			return true;
		}

		if ( ! is_string( $value ) ) {
			return false;
		}

		$text = html_entity_decode( wp_strip_all_tags( $value ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );

		return '' === preg_replace( '/[\s\x{00A0}\x{200B}\x{FEFF}]+/u', '', $text );
	}
}
