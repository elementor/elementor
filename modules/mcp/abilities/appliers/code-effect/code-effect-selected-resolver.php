<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect;

use Closure;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Stored_Code_Effects;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effect_Selected_Resolver {

	private Closure $get_stored_code_effects;

	private Closure $can_author_code_effects;

	/**
	 * @param Closure $get_stored_code_effects Returns the stored code effects keyed by interaction id.
	 */
	public function __construct( Closure $get_stored_code_effects, Closure $can_author_code_effects ) {
		$this->get_stored_code_effects = $get_stored_code_effects;
		$this->can_author_code_effects = $can_author_code_effects;
	}

	public function resolve( array $plain_item, int $item_index, string $config_id, Warnings_Bag $warnings ): array {
		$code_effect = $plain_item['animation']['code_effect'] ?? null;

		if ( ! is_array( $code_effect ) ) {
			return $plain_item;
		}

		$interaction_id = $plain_item['interaction_id'] ?? null;
		$stored_item = is_string( $interaction_id ) ? ( ( $this->get_stored_code_effects )()[ $interaction_id ] ?? null ) : null;

		$plain_item['animation']['code_effect']['selected'] = is_array( $stored_item )
			? $this->resolve_existing_selected( $code_effect, $stored_item, $item_index, $config_id, $warnings )
			: $this->resolve_new_selected( $code_effect, $item_index, $config_id, $warnings );

		return $plain_item;
	}

	private function resolve_existing_selected(
		array $code_effect,
		array $stored_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): int {
		if ( ! ( $this->can_author_code_effects )() ) {
			return $this->resolve_by_stored_order( $code_effect, $stored_item, $item_index, $config_id, $warnings );
		}

		if ( is_int( $code_effect['selected'] ?? null ) ) {
			return $this->resolve_new_selected( $code_effect, $item_index, $config_id, $warnings );
		}

		return $this->follow_stored_selected( $code_effect, $stored_item, $item_index, $config_id, $warnings );
	}

	private function follow_stored_selected(
		array $code_effect,
		array $stored_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): int {
		$stored_selected = $this->stored_selected_index( $stored_item );
		$selected_name = $this->option_name_at( $this->stored_options_list( $stored_item ), $stored_selected );
		$new_index = $this->index_of_option_name( $selected_name, $this->plain_options_list( $code_effect ), $stored_selected );

		if ( false !== $new_index ) {
			return $new_index;
		}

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

	private function resolve_by_stored_order(
		array $code_effect,
		array $stored_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): int {
		$stored_selected = $this->stored_selected_index( $stored_item );
		$incoming_selected = $code_effect['selected'] ?? null;

		if ( ! is_int( $incoming_selected ) ) {
			return $stored_selected;
		}

		$selected_name = $this->option_name_at( $this->plain_options_list( $code_effect ), $incoming_selected );
		$stored_index = $this->index_of_option_name( $selected_name, $this->stored_options_list( $stored_item ), $incoming_selected );

		if ( false !== $stored_index ) {
			return $stored_index;
		}

		$warnings->add(
			'code_effect_selected_option_unavailable',
			sprintf(
				'Interaction at index %d: the requested code effect option is not among the stored options, and options cannot be changed without the unfiltered_html capability; the selected option was left unchanged.',
				$item_index
			),
			$config_id
		);

		return $stored_selected;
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
		$selected = Stored_Code_Effects::get_code_effect( $stored_item )['value']['selected']['value'] ?? Code_Effect_Prop_Type::DEFAULT_SELECTED;

		return is_int( $selected ) ? $selected : Code_Effect_Prop_Type::DEFAULT_SELECTED;
	}

	private function stored_options_list( array $stored_item ): array {
		$options = Stored_Code_Effects::get_code_effect( $stored_item )['value']['options']['value'] ?? [];

		return is_array( $options ) ? array_values( $options ) : [];
	}

	private function plain_options_list( array $code_effect ): array {
		$options = $code_effect['options'] ?? [];

		return is_array( $options ) ? array_values( $options ) : [];
	}

	private function option_name_at( array $options, int $index ): ?string {
		$option = $options[ $index ] ?? null;

		if ( ! is_array( $option ) ) {
			return null;
		}

		$name = $option['name'] ?? $option['value']['name']['value'] ?? null;

		return is_string( $name ) ? $name : null;
	}

	private function index_of_option_name( ?string $name, array $options, int $preferred_index ) {
		if ( ! is_string( $name ) || '' === $name ) {
			return false;
		}

		if ( $this->option_name_at( $options, $preferred_index ) === $name ) {
			return $preferred_index;
		}

		foreach ( array_values( $options ) as $index => $option ) {
			if ( $this->option_name_at( [ $option ], 0 ) === $name ) {
				return $index;
			}
		}

		return false;
	}
}
