<?php

namespace Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\ChildrenDependencies\Children_Dependency_Evaluator;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Submenu_Entitlement;
use Elementor\Modules\AtomicWidgets\PropsResolver\Render_Props_Resolver;
use Elementor\Modules\Components\Utils\Reconcile_Component_Instance_Elements;
use Elementor\Plugin;
use Elementor\Element_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Keeps the Submenu layers of a Menu entry and the indicator layers of its Pro trigger in sync with their settings on
 * server writes, the way the editor does with its children dependencies, and never fails a write.
 *
 * Turning the entry's Submenu on adds the default trigger and Submenu, turning it off removes them. Turning it on
 * while Submenu creation is locked is refused: the setting is reset, the rest of the write is kept, and it is reported.
 * A Submenu that is already on is never touched, so existing Submenus stay editable on any license.
 */
class Menu_Submenu_Reconciler {

	const CODE_SUBMENU_REFUSED = 'menu_submenu_refused';
	const CODE_LAYERS_ADDED = 'menu_submenu_layers_added';
	const CODE_LAYERS_REMOVED = 'menu_submenu_layers_removed';

	const ACTION_SETTING_RESET = 'setting_reset';

	const CHANGE_ADDED = 'added';
	const CHANGE_REMOVED = 'removed';

	const SUBMENU_TYPES = [ Menu_Structure_Guard::SUBMENU_TRIGGER, Menu_Structure_Guard::SUBMENU ];

	const RECONCILED_TYPES = [ Menu_Structure_Guard::ENTRY, Menu_Structure_Guard::SUBMENU_TRIGGER ];

	private bool $is_locked;

	/**
	 * @var callable
	 */
	private $context_provider;

	/**
	 * @var callable|null
	 */
	private $id_generator;

	/**
	 * @param bool|null     $is_locked        Whether new Submenus are locked, defaults to the license rule.
	 * @param callable|null $context_provider fn( array $node ): array{rules: array, settings: array}, defaults to the element's own rules.
	 * @param callable|null $id_generator     fn( array $element ): array giving a new element and its children ids, none when ids are assigned later.
	 */
	public function __construct( ?bool $is_locked = null, ?callable $context_provider = null, ?callable $id_generator = null ) {
		$this->is_locked = $is_locked ?? Submenu_Entitlement::is_locked();
		$this->context_provider = $context_provider ?? [ $this, 'read_element_context' ];
		$this->id_generator = $id_generator;
	}

	/**
	 * @param array         $nodes          Element tree (or subtrees) as it will be written.
	 * @param array|null    $previous_nodes The tree before the write, or null when every element is new.
	 * @param callable|null $labeler        Optional fn( array $node ): string naming an element in the report.
	 * @param string|null   $within_id      Reconcile only inside the element with this id.
	 *
	 * @return array{nodes: array, omitted: array[], warnings: array<array{code: string, element_id: string, message: string}>, changes: array[]}
	 */
	public function reconcile( array $nodes, ?array $previous_nodes = null, ?callable $labeler = null, ?string $within_id = null ): array {
		$result = [
			'omitted' => [],
			'warnings' => [],
			'changes' => [],
		];

		$previous_states = null === $previous_nodes ? [] : $this->collect_states( $previous_nodes );
		$label = $labeler ?? fn( array $node ) => (string) ( $node['id'] ?? '' );

		$result['nodes'] = $this->reconcile_nodes( $nodes, [], $previous_states, $label, null === $within_id, $within_id, $result );

		return $result;
	}

	private function reconcile_nodes( array $nodes, array $path, array $previous_states, callable $label, bool $active, ?string $within_id, array &$result ): array {
		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$node_path = array_merge( $path, [ $index ] );
			$node_active = $active || ( null !== $within_id && ( $node['id'] ?? null ) === $within_id );

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$node['elements'] = $this->reconcile_nodes( $node['elements'], $node_path, $previous_states, $label, $node_active, $within_id, $result );
			}

			if ( $node_active && in_array( Nesting_Guard::get_type( $node ), self::RECONCILED_TYPES, true ) ) {
				$known = array_key_exists( (string) ( $node['id'] ?? '' ), $previous_states ) && '' !== (string) ( $node['id'] ?? '' );
				$previous = $known ? $previous_states[ (string) $node['id'] ] : null;

				$node = $this->reconcile_node( $node, $node_path, $previous, $label, $result );
			}

			$nodes[ $index ] = $node;
		}

		return $nodes;
	}

	/**
	 * Previous is which layers were wanted before the write, or null for a new element.
	 */
	private function reconcile_node( array $node, array $path, ?array $previous, callable $label, array &$result ): array {
		$context = ( $this->context_provider )( $node );
		$rules = $context['rules'] ?? [];

		if ( empty( $rules ) ) {
			return $node;
		}

		$wanted = $this->wanted_layers( $rules, $context['settings'] ?? [] );

		if ( $this->is_refused( $node, $wanted, $previous ) ) {
			return $this->refuse( $node, $path, $label, $result );
		}

		$is_new_trigger = null === $previous && Menu_Structure_Guard::SUBMENU_TRIGGER === Nesting_Guard::get_type( $node );

		foreach ( $rules as $rule ) {
			$child_type = (string) ( $rule['child_type'] ?? '' );
			$was_wanted = $previous[ $child_type ] ?? null;
			$children = array_values( $node['elements'] ?? [] );
			$position = Reconcile_Component_Instance_Elements::find_child_index( $children, $child_type );

			if ( $wanted[ $child_type ] && $position < 0 && true !== $was_wanted ) {
				$node = $this->add_layer( $node, $path, $rule, $label, $result );
				continue;
			}

			// A new trigger has no earlier state, so indicator layers its settings do not want are removed.
			if ( ! $wanted[ $child_type ] && $position >= 0 && ( true === $was_wanted || $is_new_trigger ) ) {
				$node = $this->remove_layer( $node, $path, $child_type, $position, $label, $result );
			}
		}

		return $node;
	}

	private function is_refused( array $node, array $wanted, ?array $previous ): bool {
		if ( ! $this->is_locked || Menu_Structure_Guard::ENTRY !== Nesting_Guard::get_type( $node ) ) {
			return false;
		}

		$turned_on = ( $wanted[ Menu_Structure_Guard::SUBMENU ] ?? false ) && true !== ( $previous[ Menu_Structure_Guard::SUBMENU ] ?? null );

		return $turned_on;
	}

	private function refuse( array $node, array $path, callable $label, array &$result ): array {
		$settings = is_array( $node['settings'] ?? null ) ? $node['settings'] : [];
		$settings[ Menu_Structure_Guard::SUBMENU_FLAG ] = [
			'$$type' => 'boolean',
			'value' => false,
		];
		$node['settings'] = $settings;

		foreach ( array_reverse( array_values( $node['elements'] ?? [] ), true ) as $position => $child ) {
			if ( is_array( $child ) && in_array( Nesting_Guard::get_type( $child ), self::SUBMENU_TYPES, true ) ) {
				$node = $this->remove_layer( $node, $path, Nesting_Guard::get_type( $child ), $position, $label, $result, false );
			}
		}

		$result['omitted'][] = [
			'code' => self::CODE_SUBMENU_REFUSED,
			'element_id' => $label( $node ),
			'element_type' => Nesting_Guard::get_type( $node ),
			'action' => self::ACTION_SETTING_RESET,
			'reason' => 'Submenu creation is not available on this license, so the Submenu of this entry was left off and the rest was kept. Existing Submenus stay editable.',
			'conflicts_with' => '',
		];

		return $node;
	}

	private function add_layer( array $node, array $path, array $rule, callable $label, array &$result ): array {
		$child_type = (string) $rule['child_type'];
		$model = $this->build_model( $rule['default_model'] ?? [ 'elType' => $child_type ], $child_type );
		$model = $this->id_generator ? ( $this->id_generator )( $model ) : $model;
		$children = array_values( $node['elements'] ?? [] );
		$insert_at = Reconcile_Component_Instance_Elements::resolve_insert_index( $rule['position'] ?? [], $children );

		array_splice( $children, $insert_at, 0, [ $model ] );
		$node['elements'] = $children;

		$result['changes'][] = [
			'kind' => self::CHANGE_ADDED,
			'parent_path' => $path,
			'index' => $insert_at,
			'node' => $model,
		];
		$result['warnings'][] = [
			'code' => self::CODE_LAYERS_ADDED,
			'element_id' => $label( $node ),
			'message' => sprintf( 'The default <%1$s> was added to <%2$s> because its settings turn it on.', $child_type, Nesting_Guard::get_type( $node ) ),
		];

		return $node;
	}

	private function remove_layer( array $node, array $path, string $child_type, int $position, callable $label, array &$result, bool $warn = true ): array {
		$children = array_values( $node['elements'] ?? [] );

		array_splice( $children, $position, 1 );
		$node['elements'] = $children;

		$result['changes'][] = [
			'kind' => self::CHANGE_REMOVED,
			'parent_path' => $path,
			'index' => $position,
			'node' => null,
		];

		if ( $warn ) {
			$result['warnings'][] = [
				'code' => self::CODE_LAYERS_REMOVED,
				'element_id' => $label( $node ),
				'message' => sprintf( 'The <%1$s> of <%2$s> was removed because its settings turn it off.', $child_type, Nesting_Guard::get_type( $node ) ),
			];
		}

		return $node;
	}

	/**
	 * Gives a default model the children the editor would give it on creation: its default children, then its own layers.
	 */
	private function build_model( array $model, string $type ): array {
		$hydrate = ! empty( $model['hydrateDefaultChildren'] );
		unset( $model['hydrateDefaultChildren'] );

		$model['elType'] = $model['elType'] ?? $type;
		$model['settings'] = $model['settings'] ?? [];
		$model['editor_settings'] = $model['editor_settings'] ?? [];

		$children = $model['elements'] ?? [];

		if ( $hydrate && empty( $children ) ) {
			$children = $this->read_default_children( $model );
		}

		$model['elements'] = array_map(
			fn( array $child ) => $this->build_model( $child, (string) Nesting_Guard::get_type( $child ) ),
			array_values( array_filter( $children, 'is_array' ) )
		);

		$scratch = [];
		$model = $this->reconcile_node( $model, [], null, static fn() => '', $scratch );

		return $model;
	}

	/**
	 * The default children of an element type, built the way the reconciler builds layers.
	 *
	 * @return array[]
	 */
	public function build_default_children( string $type ): array {
		return array_map(
			fn( array $child ) => $this->build_model( $child, (string) Nesting_Guard::get_type( $child ) ),
			$this->read_default_children( [ 'elType' => $type ] )
		);
	}

	private function read_default_children( array $model ): array {
		$element = Plugin::$instance->elements_manager->get_element_types( (string) Nesting_Guard::get_type( $model ) );
		$config = $element ? $element->get_config() : [];

		return is_array( $config['default_children'] ?? null ) ? $config['default_children'] : [];
	}

	/**
	 * @return array<string, array<string, bool>> The layers each reconciled element wanted, by element id.
	 */
	private function collect_states( array $nodes ): array {
		$states = [];

		foreach ( $nodes as $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$id = (string) ( $node['id'] ?? '' );

			if ( '' !== $id && in_array( Nesting_Guard::get_type( $node ), self::RECONCILED_TYPES, true ) ) {
				$context = ( $this->context_provider )( $node );

				if ( ! empty( $context['rules'] ) ) {
					$states[ $id ] = $this->wanted_layers( $context['rules'], $context['settings'] ?? [] );
				}
			}

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$states += $this->collect_states( $node['elements'] );
			}
		}

		return $states;
	}

	private function wanted_layers( array $rules, array $settings ): array {
		$wanted = [];

		foreach ( $rules as $rule ) {
			$wanted[ (string) $rule['child_type'] ] = Children_Dependency_Evaluator::is_met( $rule['when'] ?? null, $settings );
		}

		return $wanted;
	}

	/**
	 * @return array{rules: array, settings: array}
	 */
	private function read_element_context( array $node ): array {
		$type = (string) ( $node['elType'] ?? Nesting_Guard::get_type( $node ) );
		$element_type = Plugin::$instance->elements_manager->get_element_types( $type );

		if ( ! $element_type instanceof Element_Base ) {
			return [
				'rules' => [],
				'settings' => [],
			];
		}

		$instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => (string) ( $node['id'] ?? 'new' ),
			'elType' => $type,
			'settings' => is_array( $node['settings'] ?? null ) ? $node['settings'] : [],
			'elements' => [],
		], [], $element_type );

		if ( ! $instance || ! Utils::is_atomic( $instance ) ) {
			return [
				'rules' => [],
				'settings' => [],
			];
		}

		return [
			'rules' => $instance->get_config()['children_dependencies'] ?? [],
			'settings' => Render_Props_Resolver::for_settings()->resolve( $instance::get_props_schema(), $instance->get_settings() ),
		];
	}
}
