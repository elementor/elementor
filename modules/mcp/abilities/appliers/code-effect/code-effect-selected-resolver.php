<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect;

use Closure;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effect_Selected_Resolver {

	/** @var array<string, array> */
	private array $stored_code_effects;

	private Closure $user_has_unfiltered_html;

	/**
	 * @param array<string, array> $stored_code_effects
	 */
	public function __construct( array $stored_code_effects, ?Closure $user_has_unfiltered_html = null ) {
		$this->stored_code_effects = $stored_code_effects;
		$this->user_has_unfiltered_html = $user_has_unfiltered_html ?? fn() => current_user_can( 'unfiltered_html' );
	}

	public function resolve( array $plain_item, int $item_index, string $config_id, Warnings_Bag $warnings ): array {
		$code_effect = $plain_item['animation']['code_effect'] ?? null;

		if ( ! is_array( $code_effect ) ) {
			return $plain_item;
		}

		$interaction_id = $plain_item['interaction_id'] ?? null;
		$stored_item = is_string( $interaction_id ) ? ( $this->stored_code_effects[ $interaction_id ] ?? null ) : null;

		if ( is_array( $stored_item ) ) {
			$plain_item['animation']['code_effect']['selected'] = $this->resolve_existing_selected(
				$code_effect,
				$stored_item,
				$item_index,
				$config_id,
				$warnings
			);

			return $plain_item;
		}

		$plain_item['animation']['code_effect']['selected'] = $this->resolve_new_selected(
			$code_effect,
			$item_index,
			$config_id,
			$warnings
		);

		return $plain_item;
	}

	private function resolve_existing_selected(
		array $code_effect,
		array $stored_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): int {
		if ( ! ( $this->user_has_unfiltered_html )() ) {
			return $this->resolve_restricted_selected( $code_effect, $stored_item );
		}

		$stored_selected = $this->stored_selected_index( $stored_item );
		$selected_name = $this->stored_option_name_at( $stored_item, $stored_selected );
		$incoming_options = $this->plain_options_list( $code_effect );
		$new_index = $this->index_of_option_name( $selected_name, $incoming_options );

		if ( false === $new_index ) {
			$warnings->add(
				'code_effect_selected_option_removed',
				sprintf(
					'Interaction at index %d: the selected code effect option was removed; the first option will run instead.',
					$item_index
				),
				$config_id
			);

			return Code_Effect_Prop_Type::DEFAULT_SELECTED;
		}

		return $new_index;
	}

	private function resolve_restricted_selected( array $code_effect, array $stored_item ): int {
		$stored_selected = $this->stored_selected_index( $stored_item );
		$incoming_selected = $code_effect['selected'] ?? $stored_selected;
		$incoming_options = $this->plain_options_list( $code_effect );
		$selected_name = $incoming_options[ $incoming_selected ]['name'] ?? null;
		$stored_options = $this->stored_options_list( $stored_item );
		$stored_index = $this->index_of_option_name( $selected_name, $stored_options );

		if ( false === $stored_index ) {
			return $stored_selected;
		}

		return $stored_index;
	}

	private function resolve_new_selected(
		array $code_effect,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): int {
		$options = $this->plain_options_list( $code_effect );
		$selected = $code_effect['selected'] ?? Code_Effect_Prop_Type::DEFAULT_SELECTED;

		if ( is_int( $selected ) && $selected >= 0 && $selected < count( $options ) ) {
			return $selected;
		}

		$warnings->add(
			'code_effect_selected_out_of_range',
			sprintf(
				'Interaction at index %d: code_effect selected is out of range; defaulting to the first option.',
				$item_index
			),
			$config_id
		);

		return Code_Effect_Prop_Type::DEFAULT_SELECTED;
	}

	private function stored_selected_index( array $stored_item ): int {
		$code_effect = $stored_item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? null;

		if ( ! is_array( $code_effect ) ) {
			return Code_Effect_Prop_Type::DEFAULT_SELECTED;
		}

		$selected = $code_effect['value']['selected']['value'] ?? Code_Effect_Prop_Type::DEFAULT_SELECTED;

		return is_int( $selected ) ? $selected : Code_Effect_Prop_Type::DEFAULT_SELECTED;
	}

	private function stored_options_list( array $stored_item ): array {
		$code_effect = $stored_item['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? null;

		if ( ! is_array( $code_effect ) ) {
			return [];
		}

		$options = $code_effect['value']['options']['value'] ?? [];

		return is_array( $options ) ? array_values( $options ) : [];
	}

	private function stored_option_name_at( array $stored_item, int $index ): ?string {
		$options = $this->stored_options_list( $stored_item );
		$option = $options[ $index ] ?? null;

		if ( ! is_array( $option ) ) {
			return null;
		}

		$name = $option['value']['name']['value'] ?? null;

		return is_string( $name ) ? $name : null;
	}

	private function plain_options_list( array $code_effect ): array {
		$options = $code_effect['options'] ?? [];

		return is_array( $options ) ? array_values( $options ) : [];
	}

	/**
	 * @param array<int, array<string, mixed>> $options
	 */
	private function index_of_option_name( ?string $name, array $options ): int|false {
		if ( ! is_string( $name ) || '' === $name ) {
			return false;
		}

		foreach ( $options as $index => $option ) {
			if ( is_array( $option ) && ( $option['name'] ?? null ) === $name ) {
				return (int) $index;
			}
		}

		foreach ( $options as $index => $option ) {
			if ( is_array( $option ) && ( $option['value']['name']['value'] ?? null ) === $name ) {
				return (int) $index;
			}
		}

		return false;
	}
}