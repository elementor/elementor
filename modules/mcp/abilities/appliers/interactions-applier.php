<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers;

use Closure;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Code_Effect_Editable_Values;
use Elementor\Modules\Interactions\Fired_Events;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Option_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use Elementor\Modules\Interactions\Props\Interaction_Item_Prop_Type;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use Elementor\Modules\Interactions\Stored_Code_Effects;
use Elementor\Modules\Interactions\Validation;
use Elementor\Modules\Interactions\Validators\Event_Value;
use Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect\Code_Effect_Defaults;
use Elementor\Modules\Mcp\Abilities\Appliers\CodeEffect\Code_Effect_Selected_Resolver;
use Elementor\Modules\Mcp\Abilities\Utils\Interaction_Reasons;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interactions_Applier {
	const ITEM_WARNINGS_FILTER = 'elementor/mcp/interactions/item_warnings';
	const CODE_EFFECT_PLAIN_ITEM_FILTER = 'elementor/mcp/interactions/code_effect_plain_item';

	/**
	 * Events an element can receive that no interaction fires.
	 *
	 * @internal Not a public API yet.
	 */
	const DECLARED_EVENTS_FILTER = 'elementor/mcp/interactions/declared_events';

	private Plain_Values_Resolver $plain_values_resolver;

	/** @var array<string, string[]> */
	private array $declared_events = [];

	private Closure $is_code_interactions_active;

	private Closure $get_item_warnings;

	private Closure $can_author_code_effects;

	private Closure $code_effect_plain_item_filter;

	/** @var array<string, array>|Closure */
	private $stored_code_effects;

	private Code_Effect_Selected_Resolver $selected_resolver;

	public function __construct(
		?Plain_Values_Resolver $plain_values_resolver = null,
		?Closure $is_code_interactions_active = null,
		?Closure $get_item_warnings = null,
		?Closure $can_author_code_effects = null,
		$stored_code_effects = [],
		?Closure $filter_code_effect_plain_item = null
	) {
		$this->code_effect_plain_item_filter = $filter_code_effect_plain_item ?? fn( array $plain_item, int $item_index, string $config_id, Warnings_Bag $warnings, ?array $stored_item ) => apply_filters( self::CODE_EFFECT_PLAIN_ITEM_FILTER, $plain_item, $item_index, $config_id, $warnings, $stored_item );
		$this->plain_values_resolver = $plain_values_resolver ?? Atomic_Widgets_Module::instance()->get_settings_plain_values_resolver();
		$this->is_code_interactions_active = $is_code_interactions_active ?? fn() => Interactions_Module::is_code_interactions_active();
		$this->get_item_warnings = $get_item_warnings ?? fn( array $plain_item, array $resolved, $item_index, string $config_id, ?array $stored_item ) => apply_filters( self::ITEM_WARNINGS_FILTER, [], $plain_item, $resolved, $item_index, $config_id, $stored_item );
		$this->stored_code_effects = $stored_code_effects;
		$this->can_author_code_effects = $can_author_code_effects ?? fn() => Code_Effect_Authoring::can_author();
		$this->selected_resolver = new Code_Effect_Selected_Resolver( fn() => $this->get_stored_code_effects(), $this->can_author_code_effects );
	}

	/**
	 * @param array<string, string[]> $declared_events Config id => events it can receive that no interaction fires.
	 */
	public function with_declared_events( array $declared_events ): self {
		$applier = clone $this;
		$applier->declared_events = $declared_events;

		return $applier;
	}

	/**
	 * @param array<string, array&>            $index        Index of subtree refs.
	 * @param array<string, array<int, array>> $interactions Per-config-id list of native-shape interaction items.
	 * @param array                            $document_tree Saved elements of the target document, used to find events fired outside this call.
	 *
	 * @return array{error: null, warnings: Warnings_Bag}
	 */
	public function apply( array &$index, array $interactions, array $document_tree = [] ): array {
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
		$built_by_config = $this->reject_unfired_listeners( $built_by_config, $document_tree, $applied_config_ids, $warnings );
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
				$this->keep_unavailable_code_effect( $plain_item, $item_index, $config_id, $warnings, $built );
				continue;
			}

			$stored_item = null;

			if ( $this->is_code_effect_item( $plain_item ) ) {
				[ $prepared_item, $stored_item ] = $this->prepare_code_effect_item( $plain_item, (int) $item_index, $config_id, $warnings );

				if ( null === $prepared_item ) {
					if ( null !== $stored_item ) {
						$built[ $item_index ] = $stored_item;
					}

					continue;
				}

				$plain_item = $prepared_item;
			}

			$resolved = $this->plain_values_resolver->resolve( $plain_item, $prop_type );
			$incoming_resolved = $resolved;

			if ( null !== $resolved && null !== $stored_item && ! ( $this->can_author_code_effects )() ) {
				$resolved = $this->with_editable_values_only( $resolved, $stored_item );
			}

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

			$invalid_config_messages = Interaction_Reasons::invalid_config_messages( $resolved, $item_index );

			if ( ! empty( $invalid_config_messages ) ) {
				foreach ( $invalid_config_messages as $message ) {
					$warnings->add( 'interaction_invalid', $message, $config_id );
				}

				continue;
			}

			if ( ! ( new Validation() )->is_valid_interaction_item( $resolved ) ) {
				$this->add_invalid_item_warnings( $plain_item, $item_index, $config_id, $warnings );
				continue;
			}

			$this->warn_about_ignored_fields( $plain_item, $incoming_resolved, $item_index, $config_id, $warnings );
			$this->warn_when_code_cannot_be_authored( $incoming_resolved, $stored_item, $item_index, $config_id, $warnings );
			$this->add_item_warnings( $plain_item, $resolved, $item_index, $config_id, $stored_item, $warnings );

			$built[ $item_index ] = $resolved;
		}

		return $built;
	}

	private function keep_unavailable_code_effect( array $plain_item, $item_index, string $config_id, Warnings_Bag $warnings, array &$built ): void {
		$stored_item = $this->find_stored_code_effect_item( $plain_item );

		if ( null !== $stored_item ) {
			$built[ $item_index ] = $stored_item;
		}

		$warnings->add(
			'code_effect_experiment_inactive',
			sprintf(
				'Interaction at index %d was not saved: code effects are not available on this site. %s',
				$item_index,
				$this->rejection_outcome( $stored_item )
			),
			$config_id
		);
	}

	private function warn_about_ignored_fields( array $plain_item, array $resolved, $item_index, string $config_id, Warnings_Bag $warnings ): void {
		$message = Interaction_Reasons::ignored_fields_message( $plain_item, $resolved, $item_index );

		if ( null !== $message ) {
			$warnings->add( 'interaction_field_ignored', $message, $config_id );
		}
	}

	private function prepare_code_effect_item( array $plain_item, int $item_index, string $config_id, Warnings_Bag $warnings ): array {
		$plain_item = Code_Effect_Defaults::fill( $plain_item );
		$stored_item = $this->find_stored_code_effect_item( $plain_item );

		if ( $this->discards_incoming_options( $stored_item ) ) {
			return [ $this->selected_resolver->resolve( $plain_item, $item_index, $config_id, $warnings ), $stored_item ];
		}

		$plain_item = $this->filter_code_effect_plain_item( $plain_item, $item_index, $config_id, $warnings, $stored_item );

		if ( null === $plain_item || $this->reject_invalid_code_effect_plain_item( $plain_item, $item_index, $config_id, $stored_item, $warnings ) ) {
			return [ null, $stored_item ];
		}

		return [ $this->selected_resolver->resolve( $plain_item, $item_index, $config_id, $warnings ), $stored_item ];
	}

	private function discards_incoming_options( ?array $stored_item ): bool {
		return null !== $stored_item && ! ( $this->can_author_code_effects )();
	}

	private function get_stored_code_effects(): array {
		if ( $this->stored_code_effects instanceof Closure ) {
			$this->stored_code_effects = Code_Effect_Code_Refs::inline_in_items( ( $this->stored_code_effects )() );
		}

		return $this->stored_code_effects;
	}

	private function with_editable_values_only( array $resolved, array $stored_item ): array {
		$incoming_code_effect = $resolved['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] ?? null;

		if ( ! is_array( $incoming_code_effect ) ) {
			return $resolved;
		}

		$resolved['value']['animation']['value'][ Code_Effect_Prop_Type::ANIMATION_KEY ] = Code_Effect_Editable_Values::merge(
			Stored_Code_Effects::get_code_effect( $stored_item ),
			$incoming_code_effect
		);

		return $resolved;
	}

	private function warn_when_code_cannot_be_authored( array $resolved, ?array $stored_item, $item_index, string $config_id, Warnings_Bag $warnings ): void {
		if ( ! $this->is_code_effect_item_resolved( $resolved ) || ( $this->can_author_code_effects )() ) {
			return;
		}

		$incoming_code_effect = Stored_Code_Effects::get_code_effect( $resolved );

		if ( null !== $stored_item && Code_Effect_Editable_Values::has_same_definition( Stored_Code_Effects::get_code_effect( $stored_item ), $incoming_code_effect ) ) {
			return;
		}

		$warnings->add(
			'code_effect_requires_unfiltered_html',
			sprintf(
				'Interaction at index %d was not saved as written: adding or changing code effect code requires the unfiltered_html capability. Only the selected option and the parameter values of an existing code effect can be changed.',
				$item_index
			),
			$config_id
		);
	}

	private function filter_code_effect_plain_item( array $plain_item, int $item_index, string $config_id, Warnings_Bag $warnings, ?array $stored_item ): ?array {
		$filtered = ( $this->code_effect_plain_item_filter )( $plain_item, $item_index, $config_id, $warnings, $stored_item );

		if ( null === $filtered ) {
			return null;
		}

		return is_array( $filtered ) ? $filtered : $plain_item;
	}

	private function is_code_effect_item_resolved( array $resolved ): bool {
		return Presets::CODE_EFFECT === ( $resolved['value']['animation']['value']['effect']['value'] ?? null );
	}

	private function add_item_warnings( array $plain_item, array $resolved, $item_index, string $config_id, ?array $stored_item, Warnings_Bag $warnings ): void {
		$item_warnings = ( $this->get_item_warnings )( $plain_item, $resolved, $item_index, $config_id, $stored_item );

		foreach ( is_array( $item_warnings ) ? $item_warnings : [] as $item_warning ) {
			if ( $this->is_valid_item_warning( $item_warning ) ) {
				$warnings->add( $item_warning['code'], $item_warning['message'], $config_id );
			}
		}
	}

	private function is_valid_item_warning( $item_warning ): bool {
		return is_array( $item_warning )
			&& is_string( $item_warning['code'] ?? null ) && '' !== $item_warning['code']
			&& is_string( $item_warning['message'] ?? null ) && '' !== $item_warning['message'];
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
			$declared_events = $this->get_declared_events( (string) $config_id, $document_tree );
			$built_by_config[ $config_id ] = array_filter(
				$items,
				function ( $item, $item_index ) use ( $fired_events, $declared_events, $config_id, $warnings ) {
					$listened_event = Event_Value::get_listened_event( $item['value'] ?? [] );

					if ( null === $listened_event || isset( $fired_events[ $listened_event ] ) || in_array( $listened_event, $declared_events, true ) ) {
						return true;
					}

					$warnings->add(
						'interaction_event_not_fired',
						sprintf( 'Interaction at index %d was not applied: it listens to the event "%s", which no interaction in this document fires. Use the fires_event of an existing interaction, or add the emitter in the same call.', $item_index, $listened_event ),
						(string) $config_id
					);

					return false;
				},
				ARRAY_FILTER_USE_BOTH
			);
		}

		return array_filter( $built_by_config );
	}

	private function get_declared_events( string $config_id, array $document_tree ): array {
		$declared_events = apply_filters( self::DECLARED_EVENTS_FILTER, $this->declared_events[ $config_id ] ?? [], $config_id, $document_tree );

		return is_array( $declared_events ) ? $declared_events : [];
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

	private function find_stored_code_effect_item( array $plain_item ): ?array {
		$interaction_id = $plain_item['interaction_id'] ?? null;

		if ( ! is_string( $interaction_id ) ) {
			return null;
		}

		$stored_item = $this->get_stored_code_effects()[ $interaction_id ] ?? null;

		return is_array( $stored_item ) ? $stored_item : null;
	}

	private function reject_invalid_code_effect_plain_item(
		array $plain_item,
		int $item_index,
		string $config_id,
		?array $stored_item,
		Warnings_Bag $warnings
	): bool {
		$options = $plain_item['animation']['code_effect']['options'] ?? [];
		$options = is_array( $options ) ? array_values( $options ) : [];
		$option_count = count( $options );

		if ( $option_count < Code_Effect_Options_Prop_Type::MIN_OPTIONS || $option_count > Code_Effect_Options_Prop_Type::MAX_OPTIONS ) {
			$warnings->add(
				'code_effect_options_count',
				sprintf(
					'Interaction at index %d was not saved: code_effect options must contain between %d and %d items. %s',
					$item_index,
					Code_Effect_Options_Prop_Type::MIN_OPTIONS,
					Code_Effect_Options_Prop_Type::MAX_OPTIONS,
					$this->rejection_outcome( $stored_item )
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
						'Interaction at index %d was not saved: code effect option %d has an invalid name. A name must be a non-empty single-line string of at most %d characters. %s',
						$item_index,
						$option_index,
						Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH,
						$this->rejection_outcome( $stored_item )
					),
					$config_id
				);

				return true;
			}
		}

		return false;
	}

	private function rejection_outcome( ?array $stored_item ): string {
		return null === $stored_item ? 'No interaction was created.' : 'The existing interaction was kept unchanged.';
	}

	private function is_valid_code_effect_option_name( $name ): bool {
		if ( ! is_string( $name ) ) {
			return false;
		}

		$pattern = sprintf( '/\A[^\r\n]{1,%d}\z/u', Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH );

		return 1 === preg_match( $pattern, $name );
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

		$off_list_keys = $this->find_off_list_number_params( $plain_item );

		if ( ! empty( $off_list_keys ) ) {
			$warnings->add(
				'code_effect_param_unsupported_control',
				sprintf(
					'Interaction at index %d: param(s) %s use an unsupported control. Use control "size" with "units" for numeric values.',
					$item_index,
					implode( ', ', $off_list_keys )
				),
				$config_id
			);
		}

		$warnings->add(
			'interaction_invalid',
			sprintf( 'Interaction at index %d was not saved because it is invalid. Check trigger, animation.effect, animation.type, animation.direction and timing_config (required, with units and no negative values) against elementor://interactions/schema.', $item_index ),
			$config_id
		);
	}

	private function find_off_list_number_params( array $plain_item ): array {
		$options = $plain_item['animation']['code_effect']['options'] ?? [];
		$keys = [];

		foreach ( is_array( $options ) ? $options : [] as $option ) {
			$params = is_array( $option ) && is_array( $option['params'] ?? null ) ? $option['params'] : [];

			foreach ( $params as $param ) {
				$key = is_array( $param ) ? ( $param['key'] ?? null ) : null;

				if ( is_string( $key ) && Code_Effect_Param_Prop_Type::NUMBER_CONTROL === ( $param['control'] ?? null ) && ! Code_Effect_Param_Prop_Type::is_number_name( $key ) ) {
					$keys[] = $key;
				}
			}
		}

		return array_values( array_unique( $keys ) );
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
