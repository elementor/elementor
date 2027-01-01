<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The named elements (parts) of a widget template or instance.
 */
class Template_Parts {
	/**
	 * Calls `$visit( array &$element, string $part )` for every part, the element itself included.
	 * Slot content isn't part of the widget, so the walk doesn't go below a slot.
	 */
	public static function walk( array &$element, callable $visit ): void {
		$part = $element[ Widget_Markers::PART_KEY ] ?? null;

		if ( is_string( $part ) && '' !== $part ) {
			$visit( $element, $part );
		}

		if ( ! empty( $element[ Widget_Markers::SLOT_KEY ] ) || empty( $element['elements'] ) || ! is_array( $element['elements'] ) ) {
			return;
		}

		foreach ( array_keys( $element['elements'] ) as $index ) {
			self::walk( $element['elements'][ $index ], $visit );
		}
	}

	/**
	 * Leaves out the parts new widgets start without (`removed`): the template keeps them so their field can add them.
	 */
	public static function without_removed( array $element ): array {
		if ( ! empty( $element[ Widget_Markers::SLOT_KEY ] ) || empty( $element['elements'] ) || ! is_array( $element['elements'] ) ) {
			return $element;
		}

		$kept = array_filter( $element['elements'], fn ( $child ) => ! is_array( $child ) || empty( $child[ Widget_Markers::REMOVED_KEY ] ) );
		$element['elements'] = array_values( array_map(
			fn ( $child ) => is_array( $child ) ? self::without_removed( $child ) : $child,
			$kept
		) );

		return $element;
	}

	/**
	 * `$repeated_names` comes from the definition's repeaters (`Repeaters::get_repeated_part_names()`); without it,
	 * names used more than once in the template are treated as repeated.
	 *
	 * @param array         $template
	 * @param string[]|null $repeated_names
	 *
	 * @return array<string, array{type: string, slot?: true, repeated?: true}> Part name => its element type, and whether it's a slot or repeated.
	 */
	public static function describe( array $template, ?array $repeated_names = null ): array {
		$parts = [];

		self::walk( $template, function ( array &$element, string $part ) use ( &$parts ): void {
			$parts[ $part ] = [ 'type' => self::get_element_type( $element ) ];

			if ( ! empty( $element[ Widget_Markers::SLOT_KEY ] ) ) {
				$parts[ $part ]['slot'] = true;
			}
		} );

		foreach ( $repeated_names ?? self::get_repeated_names( $template ) as $part ) {
			if ( isset( $parts[ $part ] ) ) {
				$parts[ $part ]['repeated'] = true;
			}
		}

		return $parts;
	}

	/**
	 * @return string[] Part names used by more than one element: repeater items share their parts' names.
	 */
	public static function get_repeated_names( array $element ): array {
		$names = [];

		self::walk( $element, function ( array &$part_element, string $part ) use ( &$names ): void {
			$names[] = $part;
		} );

		return array_keys( array_filter( array_count_values( $names ), fn ( int $count ) => $count > 1 ) );
	}

	public static function get_element_type( array $element ): string {
		$type_key = Template_Rules::WIDGET_EL_TYPE === ( $element[ Template_Rules::EL_TYPE_KEY ] ?? null )
			? Template_Rules::WIDGET_TYPE_KEY
			: Template_Rules::EL_TYPE_KEY;

		return (string) ( $element[ $type_key ] ?? '' );
	}
}
