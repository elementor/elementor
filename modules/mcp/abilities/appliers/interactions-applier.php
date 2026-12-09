<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers;

use Closure;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Option_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Interactions\Props\Interaction_Item_Prop_Type;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect\Code_Effect_Defaults;
use Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect\Code_Effect_Selected_Resolver;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interactions_Applier {

	private Plain_Values_Resolver $plain_values_resolver;

	private Closure $is_code_interactions_active;

	/** @var array<string, array> */
	private array $stored_code_effects;

	private Closure $user_has_unfiltered_html;

	/**
	 * @param array<string, array> $stored_code_effects
	 */
	public function __construct(
		?Plain_Values_Resolver $plain_values_resolver = null,
		?Closure $is_code_interactions_active = null,
		array $stored_code_effects = [],
		?Closure $user_has_unfiltered_html = null
	) {
		$this->plain_values_resolver = $plain_values_resolver ?? Atomic_Widgets_Module::instance()->get_settings_plain_values_resolver();
		$this->is_code_interactions_active = $is_code_interactions_active ?? fn() => Interactions_Module::is_code_interactions_active();
		$this->stored_code_effects = $stored_code_effects;
		$this->user_has_unfiltered_html = $user_has_unfiltered_html ?? fn() => current_user_can( 'unfiltered_html' );
	}

	/**
	 * @param array<string, array&>            $index        Index of subtree refs.
	 * @param array<string, array<int, array>> $interactions Per-config-id list of native-shape interaction items.
	 *
	 * @return array{error: null, warnings: Warnings_Bag}
	 */
	public function apply( array &$index, array $interactions ): array {
		$warnings = Warnings_Bag::make();

		if ( empty( $interactions ) ) {
			return [
				'error' => null,
				'warnings' => $warnings,
			];
		}

		foreach ( $interactions as $config_id => $items ) {
			if ( ! isset( $index[ $config_id ] ) ) {
				continue;
			}

			if ( ! is_array( $items ) ) {
				$warnings->add(
					'interaction_invalid',
					'Interactions must be an array of interaction items. See elementor://interactions/schema.',
					(string) $config_id
				);
				continue;
			}

			if ( empty( $items ) ) {
				$index[ $config_id ]['interactions'] = [
					'items' => [],
					'version' => Interactions_Schema::get_interactions_schema()['version'],
				];
				continue;
			}

			$built_items = $this->resolve_items( $items, (string) $config_id, $warnings );

			if ( empty( $built_items ) ) {
				continue;
			}

			$index[ $config_id ]['interactions'] = [
				'items' => $built_items,
				'version' => Interactions_Schema::get_interactions_schema()['version'],
			];
		}

		return [
			'error' => null,
			'warnings' => $warnings,
		];
	}

	private function resolve_items( array $items, string $config_id, Warnings_Bag $warnings ): array {
		$prop_type = Interaction_Item_Prop_Type::make();
		$built = [];

		foreach ( $items as $item_index => $plain_item ) {
			if ( ! is_array( $plain_item ) ) {
				$warnings->add(
					'interaction_invalid',
					sprintf( 'Interaction at index %d must be an object. See elementor://interactions/schema.', $item_index ),
					$config_id
				);
				continue;
			}

			if ( $this->is_code_effect_item( $plain_item ) && ! ( $this->is_code_interactions_active )() ) {
				$warnings->add(
					'code_effect_experiment_inactive',
					sprintf( 'Interaction at index %d was not saved: code effects are not available because the code interactions experiment is not active.', $item_index ),
					$config_id
				);
				continue;
			}

			$stored_item = null;

			if ( $this->is_code_effect_item( $plain_item ) ) {
				$plain_item = Code_Effect_Defaults::fill( $plain_item );

				if ( $this->reject_invalid_code_effect_plain_item( $plain_item, (int) $item_index, $config_id, $warnings ) ) {
					continue;
				}

				$selected_resolver = new Code_Effect_Selected_Resolver( $this->stored_code_effects, $this->user_has_unfiltered_html );
				$plain_item = $selected_resolver->resolve( $plain_item, (int) $item_index, $config_id, $warnings );
				$stored_item = $this->find_stored_code_effect_item( $plain_item );
			}

			$resolved = $this->plain_values_resolver->resolve( $plain_item, $prop_type );

			if ( null === $resolved || ! $prop_type->validate( $resolved ) ) {
				$this->add_invalid_item_warnings( $plain_item, $item_index, $config_id, $warnings );
				continue;
			}

			if ( $this->is_code_effect_item( $plain_item ) ) {
				$this->add_code_effect_filter_warnings( $resolved, $stored_item, (int) $item_index, $config_id, $warnings );
			}

			$built[] = $resolved;
		}

		return $built;
	}

	private function is_code_effect_item( array $plain_item ): bool {
		return Presets::CODE_EFFECT === ( $plain_item['animation']['effect'] ?? null );
	}

	private function find_stored_code_effect_item( array $plain_item ): ?array {
		$interaction_id = $plain_item['interaction_id'] ?? null;

		if ( ! is_string( $interaction_id ) ) {
			return null;
		}

		$stored_item = $this->stored_code_effects[ $interaction_id ] ?? null;

		return is_array( $stored_item ) ? $stored_item : null;
	}

	private function reject_invalid_code_effect_plain_item(
		array $plain_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): bool {
		$options = $plain_item['animation']['code_effect']['options'] ?? [];
		$options = is_array( $options ) ? array_values( $options ) : [];
		$option_count = count( $options );

		if ( $option_count < Code_Effect_Options_Prop_Type::MIN_OPTIONS || $option_count > Code_Effect_Options_Prop_Type::MAX_OPTIONS ) {
			$warnings->add(
				'code_effect_options_count',
				sprintf(
					'Interaction at index %d was not saved: code_effect options must contain between %d and %d items.',
					$item_index,
					Code_Effect_Options_Prop_Type::MIN_OPTIONS,
					Code_Effect_Options_Prop_Type::MAX_OPTIONS
				),
				$config_id
			);

			return true;
		}

		foreach ( $options as $option_index => $option ) {
			$name = is_array( $option ) ? ( $option['name'] ?? null ) : null;

			if ( ! $this->is_valid_code_effect_option_name( $name ) ) {
				$warnings->add(
					'code_effect_option_name_invalid',
					sprintf(
						'Interaction at index %d was not saved: code effect option %d has an invalid name.',
						$item_index,
						$option_index
					),
					$config_id
				);

				return true;
			}
		}

		return false;
	}

	private function is_valid_code_effect_option_name( $name ): bool {
		if ( ! is_string( $name ) ) {
			return false;
		}

		$pattern = sprintf( '/\A[^\r\n]{1,%d}\z/u', Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH );

		return 1 === preg_match( $pattern, $name );
	}

	private function add_code_effect_filter_warnings(
		array $resolved,
		?array $stored_item,
		int $item_index,
		string $config_id,
		Warnings_Bag $warnings
	): void {
		$filter_warnings = apply_filters(
			'elementor/mcp/interactions/code_effect_warnings',
			[],
			$resolved,
			$stored_item
		);

		if ( ! is_array( $filter_warnings ) ) {
			return;
		}

		foreach ( $filter_warnings as $warning ) {
			if ( ! is_array( $warning ) ) {
				continue;
			}

			$code = $warning['code'] ?? null;
			$message = $warning['message'] ?? null;

			if ( ! is_string( $code ) || '' === $code || ! is_string( $message ) || '' === $message ) {
				continue;
			}

			$warnings->add(
				$code,
				sprintf( 'Interaction at index %d: %s', $item_index, $message ),
				$config_id
			);
		}
	}

	private function add_invalid_item_warnings( array $plain_item, $item_index, string $config_id, Warnings_Bag $warnings ): void {
		$too_long_options = $this->find_too_long_code_options( $plain_item );

		if ( ! empty( $too_long_options ) ) {
			$warnings->add(
				'code_effect_code_too_long',
				sprintf(
					'Interaction at index %d: the code of code effect option(s) %s exceeds %d characters. Shorten the code.',
					$item_index,
					implode( ', ', $too_long_options ),
					Code_Prop_Type::MAX_LENGTH
				),
				$config_id
			);
		}

		$warnings->add(
			'interaction_invalid',
			sprintf( 'Interaction at index %d could not be resolved. See elementor://interactions/schema.', $item_index ),
			$config_id
		);
	}

	private function find_too_long_code_options( array $plain_item ): array {
		$options = $plain_item['animation']['code_effect']['options'] ?? [];
		$too_long = [];

		foreach ( is_array( $options ) ? array_values( $options ) : [] as $option_index => $option ) {
			$code = $option['code'] ?? null;

			if ( is_string( $code ) && ! Code_Prop_Type::is_within_max_length( $code ) ) {
				$too_long[] = $option_index;
			}
		}

		return $too_long;
	}
}
