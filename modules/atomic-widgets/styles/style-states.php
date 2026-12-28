<?php

namespace Elementor\Modules\AtomicWidgets\Styles;

class Style_States {
	const HOVER = 'hover';
	const ACTIVE = 'active';
	const FOCUS = 'focus';
	const FOCUS_VISIBLE = 'focus-visible';
	const CHECKED = 'checked';

	const SELECTED = 'e--selected';
	const DISABLED = 'e--disabled';
	const PLAYING = 'e--playing';
	const PAUSED = 'e--paused';
	const CURRENT = 'e--current';
	const CURRENT_ANCESTOR = 'e--current-ancestor';
	const EXPANDED = 'e--expanded';
	const LEAVING = 'e--leaving';
	const EMPTY = 'e--empty';

	/**
	 * Set by a widget's handler on the parts that react to the widget's root being hovered (a card's image, for example).
	 * Not in `get_class_states_map()`: no element offers it in the Style tab.
	 */
	const ROOT_HOVERED = 'e--root-hovered';

	const MENU_ITEM_STATE_ALIASES = [
		'current' => self::CURRENT,
		'current-ancestor' => self::CURRENT_ANCESTOR,
		'expanded' => self::EXPANDED,
	];

	private static function get_pseudo_states(): array {
		return [
			self::HOVER,
			self::ACTIVE,
			self::FOCUS,
			self::FOCUS_VISIBLE,
			self::CHECKED,
		];
	}

	private static function get_class_states(): array {
		return [
			self::SELECTED,
			self::DISABLED,
			self::PLAYING,
			self::PAUSED,
			self::CURRENT,
			self::CURRENT_ANCESTOR,
			self::EXPANDED,
			self::LEAVING,
			self::ROOT_HOVERED,
			self::EMPTY,
		];
	}

	private static function get_additional_states_map(): array {
		return [
			self::HOVER => [ self::FOCUS_VISIBLE ],
		];
	}

	public static function get_selector_with_state( string $base_selector, string $state ): string {
		$additional_states = self::get_additional_states( $state );
		$all_states = [ $state, ...$additional_states ];

		foreach ( $all_states as $current_state ) {
			$selector_strings[] = $base_selector . self::get_state_selector( $current_state );
		}

		return implode( ',', $selector_strings );
	}

	public static function get_additional_states( string $state ): array {
		return self::get_additional_states_map()[ $state ] ?? [];
	}

	public static function get_state_selector( string $state ): string {
		if ( self::is_class_state( $state ) ) {
			return '.' . $state;
		}

		if ( self::is_pseudo_state( $state ) ) {
			return ':' . $state;
		}

		return $state;
	}


	public static function get_valid_states(): array {
		return [
			...array_filter( self::get_pseudo_states(), function ( $state ) {
				return ! in_array( $state, self::get_additional_states_map()[ $state ] ?? [], true );
			} ),
			...self::get_class_states(),
			null,
		];
	}

	public static function is_pseudo_state( string $state ): bool {
		return in_array( $state, self::get_pseudo_states(), true );
	}

	public static function is_class_state( string $state ): bool {
		return in_array( $state, self::get_class_states(), true );
	}

	public static function is_valid_state( $state ): bool {
		if ( null === $state ) {
			return true;
		}

		return is_string( $state ) && in_array( $state, self::get_valid_states(), true );
	}

	public static function get_class_states_map(): array {
		return [
			'selected' => [
				'name' => 'selected',
				'value' => self::SELECTED,
			],
			'disabled' => [
				'name' => 'disabled',
				'value' => self::DISABLED,
			],
			'playing' => [
				'name' => 'playing',
				'value' => self::PLAYING,
			],
			'paused' => [
				'name' => 'paused',
				'value' => self::PAUSED,
			],
			'current' => [
				'name' => 'current',
				'value' => self::CURRENT,
			],
			'current-ancestor' => [
				'name' => 'current-ancestor',
				'value' => self::CURRENT_ANCESTOR,
			],
			'expanded' => [
				'name' => 'expanded',
				'value' => self::EXPANDED,
			],
			'leaving' => [
				'name' => 'leaving',
				'value' => self::LEAVING,
			],
			'empty' => [
				'name' => 'empty',
				'value' => self::EMPTY,
			],
		];
	}

	public static function get_pseudo_states_map(): array {
		return [
			'checked' => [
				'name' => 'checked',
				'value' => self::CHECKED,
			],
		];
	}
}
