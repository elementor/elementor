<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers;

use Closure;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Fired_Events;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Interactions\Props\Interaction_Item_Prop_Type;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Interactions\Validators\Event_Value;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interactions_Applier {
	const ITEM_WARNINGS_FILTER = 'elementor/mcp/interactions/item_warnings';

	private Plain_Values_Resolver $plain_values_resolver;

	private Closure $is_code_interactions_active;

	private Closure $get_item_warnings;

	private Closure $can_author_code_effects;

	public function __construct(
		?Plain_Values_Resolver $plain_values_resolver = null,
		?Closure $is_code_interactions_active = null,
		?Closure $get_item_warnings = null,
		?Closure $can_author_code_effects = null
	) {
		$this->plain_values_resolver = $plain_values_resolver ?? Atomic_Widgets_Module::instance()->get_settings_plain_values_resolver();
		$this->is_code_interactions_active = $is_code_interactions_active ?? fn() => Interactions_Module::is_code_interactions_active();
		$this->get_item_warnings = $get_item_warnings ?? fn( array $plain_item, array $resolved, $item_index, string $config_id ) => apply_filters( self::ITEM_WARNINGS_FILTER, [], $plain_item, $resolved, $item_index, $config_id );
		$this->can_author_code_effects = $can_author_code_effects ?? fn() => Code_Effect_Authoring::can_author();
	}

	/**
	 * @param array<string, array&>            $index        Index of subtree refs.
	 * @param array<string, array<int, array>> $interactions Per-config-id list of native-shape interaction items.
	 * @param array                            $document_tree Saved elements of the target document, used to find events fired outside this call.
	 * @param bool                             $is_component_scope Inside a component every element can receive the event, so siblings count.
	 * @param array|null                       $scope_tree    Document tree including the elements of this call, keyed by config id. Defaults to $document_tree.
	 *
	 * @return array{error: null, warnings: Warnings_Bag}
	 */
	public function apply( array &$index, array $interactions, array $document_tree = [], bool $is_component_scope = false, ?array $scope_tree = null ): array {
		$warnings = Warnings_Bag::make();

		if ( empty( $interactions ) ) {
			return [
				'error' => null,
				'warnings' => $warnings,
			];
		}

		$built_by_config = [];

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

			$built_by_config[ $config_id ] = $built_items;
		}

		$applied_config_ids = array_keys( $interactions );
		$built_by_config = $is_component_scope
			? $this->reject_unfired_listeners( $built_by_config, $document_tree, $applied_config_ids, $warnings )
			: $this->reject_unreachable_listeners( $built_by_config, $document_tree, $scope_tree ?? $document_tree, $applied_config_ids, $warnings );
		$this->warn_about_orphaned_listeners( $built_by_config, $document_tree, $applied_config_ids, $warnings );

		foreach ( $built_by_config as $config_id => $built_items ) {
			$index[ $config_id ]['interactions'] = [
				'items' => array_values( $built_items ),
				'version' => Interactions_Schema::get_interactions_schema()['version'],
			];
		}

		return [
			'error' => null,
			'warnings' => $warnings,
		];
	}

	public function warn_about_removed_element( array $removed_element, array $document_tree ): Warnings_Bag {
		$warnings = Warnings_Bag::make();

		$this->warn_about_orphaned_listeners( [], $document_tree, Fired_Events::element_ids( $removed_element ), $warnings );

		return $warnings;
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

			$resolved = $this->plain_values_resolver->resolve( $plain_item, $prop_type );

			if ( null === $resolved || ! $prop_type->validate( $resolved ) ) {
				$this->add_invalid_item_warnings( $plain_item, $item_index, $config_id, $warnings );
				continue;
			}

			if ( ! Event_Value::is_valid( $resolved['value'] ?? [] ) ) {
				$warnings->add(
					'interaction_invalid',
					sprintf( 'Interaction at index %d is invalid: fires_event needs effect "code" and a kebab-case name, and trigger "event" needs a kebab-case "event" name. See elementor://interactions/schema.', $item_index ),
					$config_id
				);
				continue;
			}

			$this->add_item_warnings( $plain_item, $resolved, $item_index, $config_id, $warnings );

			$built[ $item_index ] = $resolved;
		}

		return $built;
	}

	private function add_item_warnings( array $plain_item, array $resolved, $item_index, string $config_id, Warnings_Bag $warnings ): void {
		$item_warnings = ( $this->get_item_warnings )( $plain_item, $resolved, $item_index, $config_id );

		foreach ( is_array( $item_warnings ) ? $item_warnings : [] as $item_warning ) {
			if ( isset( $item_warning['code'], $item_warning['message'] ) ) {
				$warnings->add( $item_warning['code'], $item_warning['message'], $config_id );
			}
		}
	}

	private function get_surviving_fired_events( array $built_by_config, array $document_tree, array $applied_config_ids ): array {
		return array_flip( array_merge(
			Fired_Events::collect( $document_tree, $applied_config_ids ),
			...array_values( array_map( fn( $items ) => $this->get_surviving_emitters( $items, $document_tree ), $built_by_config ) )
		) );
	}

	private function warn_about_orphaned_listeners( array $built_by_config, array $document_tree, array $applied_config_ids, Warnings_Bag $warnings ): void {
		$surviving_events = $this->get_surviving_fired_events( $built_by_config, $document_tree, $applied_config_ids );
		$listened_events = array_flip( Fired_Events::collect_listened( $document_tree, $applied_config_ids ) );

		foreach ( array_unique( Fired_Events::collect( $document_tree ) ) as $event ) {
			if ( isset( $surviving_events[ $event ] ) || ! isset( $listened_events[ $event ] ) ) {
				continue;
			}

			$warnings->add(
				'interaction_event_orphaned',
				sprintf( 'Event "%s" is no longer fired by any interaction, but other interactions still listen to it and will not run. Fire it again or update those listeners.', $event )
			);
		}
	}

	private function reject_unfired_listeners( array $built_by_config, array $document_tree, array $applied_config_ids, Warnings_Bag $warnings ): array {
		$fired_events = $this->get_surviving_fired_events( $built_by_config, $document_tree, $applied_config_ids );

		foreach ( $built_by_config as $config_id => $items ) {
			$built_by_config[ $config_id ] = $this->filter_listeners( $items, $fired_events, (string) $config_id, 'which no interaction in this document fires', $warnings );
		}

		return array_filter( $built_by_config );
	}

	private function reject_unreachable_listeners( array $built_by_config, array $document_tree, array $scope_tree, array $applied_config_ids, Warnings_Bag $warnings ): array {
		$fired_by_element = Fired_Events::collect_by_element( $document_tree, $applied_config_ids );

		foreach ( $built_by_config as $config_id => $items ) {
			$fired_by_element[ (string) $config_id ] = $this->get_surviving_emitters( $items, $document_tree );
		}

		foreach ( $built_by_config as $config_id => $items ) {
			$related_ids = Fired_Events::related_element_ids( $scope_tree, (string) $config_id );
			$related_ids = empty( $related_ids ) ? [ (string) $config_id ] : $related_ids;
			$reachable_events = array_flip( array_merge( [], ...array_map( fn( $id ) => $fired_by_element[ $id ] ?? [], $related_ids ) ) );

			$built_by_config[ $config_id ] = $this->filter_listeners( $items, $reachable_events, (string) $config_id, 'which is not fired by this element, its ancestors or its descendants (sibling events do not reach outside a component)', $warnings );
		}

		return array_filter( $built_by_config );
	}

	private function filter_listeners( array $items, array $fired_events, string $config_id, string $reason, Warnings_Bag $warnings ): array {
		return array_filter(
			$items,
			function ( $item, $item_index ) use ( $fired_events, $config_id, $reason, $warnings ) {
				$listened_event = Event_Value::get_listened_event( $item['value'] ?? [] );

				if ( null === $listened_event || isset( $fired_events[ $listened_event ] ) ) {
					return true;
				}

				$warnings->add(
					'interaction_event_not_fired',
					sprintf( 'Interaction at index %d was not applied: it listens to the event "%s", %s. Use the fires_event of an existing interaction, or add the emitter in the same call.', $item_index, $listened_event, $reason ),
					$config_id
				);

				return false;
			},
			ARRAY_FILTER_USE_BOTH
		);
	}

	private function get_surviving_emitters( array $items, array $document_tree ): array {
		if ( ( $this->can_author_code_effects )() ) {
			return $this->get_fired_events( $items );
		}

		$stored_events = Fired_Events::collect_by_interaction_id( $document_tree );
		$interaction_ids = array_filter( array_map( fn( $item ) => $item['value']['interaction_id']['value'] ?? null, $items ), 'is_string' );

		return array_values( array_intersect_key( $stored_events, array_flip( $interaction_ids ) ) );
	}

	private function get_fired_events( array $items ): array {
		return array_filter( array_map( fn( $item ) => Event_Value::get_fired_event( $item['value'] ?? [] ), $items ) );
	}

	private function is_code_effect_item( array $plain_item ): bool {
		return Presets::CODE_EFFECT === ( $plain_item['animation']['effect'] ?? null );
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
