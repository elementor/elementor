<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Structure_Guard;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Submenu_Reconciler;
use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\GlobalClasses\Global_Classes_Repository;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Stored_Code_Effect_Interactions;
use Elementor\Modules\Mcp\Abilities\Appliers\Class_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Element_Config_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Style_Applier;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Composite_Widget_Placeholders;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Composition_Persister;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Form_Structure_Validator;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Subtree_Builder;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Widget_Type_Resolver;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Xml_Parser;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Composition_Compiler {

	private const DEFAULT_PARENT_ID = 'document';
	private const DEFAULT_MODE = 'append';
	private const MODE_REPLACE_CHILDREN = 'replace_children';
	private const DOCUMENT_ROOT_WRAPPER = 'e-div-block';
	private const DOCUMENT_ROOT_V3_WRAPPER = 'container';

	private const NAME_COMES_FROM_CONFIGURATION_ID_HINT = 'The layer name is the element\'s configuration-id; rename it afterwards with elementor/manage-elements editor_settings.name.';

	public const COMPONENT_PARENT_ID = 'component';

	private ?Closed_Structure $closed_structure;
	private ?Widget_Instance_Expander $widget_instance_expander;

	private function __construct( ?Closed_Structure $closed_structure, ?Widget_Instance_Expander $widget_instance_expander ) {
		$this->closed_structure = $closed_structure;
		$this->widget_instance_expander = $widget_instance_expander;
	}

	/**
	 * `<e-widget>` is accepted only when a widget instance expander is passed (`build-composition`).
	 */
	public static function make( ?Closed_Structure $closed_structure = null, ?Widget_Instance_Expander $widget_instance_expander = null ): self {
		return new self( $closed_structure, $widget_instance_expander );
	}

	/**
	 * Elementor Pro's `elementor/manage-widget` compiles with `COMPONENT_PARENT_ID` and reads `elements`, `warnings`,
	 * `dom`, `xml_parser` and `pro_features_discovery`, so the signature and the returned keys are a Core–Pro contract
	 * (pinned by `Test_Composition_Compiler_Contract`): keep them, and deprecate before changing them.
	 *
	 * @param array     $input         Composition input using the `elementor/build-composition` shapes.
	 * @param ?Document $document      Context for resolving dynamic values, when a target document exists.
	 * @param array     $document_tree Existing document tree used for insertion-context validation.
	 * @param string    $parent_id     Target parent used for insertion-context validation.
	 *
	 * @return array{elements: array[], warnings: Warnings_Bag, dom: \DOMDocument, xml_parser: Xml_Parser, pro_features_discovery: \WP_Error[]}|\WP_Error
	 */
	public function compile(
		array $input,
		?Document $document = null,
		array $document_tree = [],
		string $parent_id = self::DEFAULT_PARENT_ID,
		string $mode = self::DEFAULT_MODE
	) {
		$xml_parser = new Xml_Parser();
		$widget_placeholders = new Composite_Widget_Placeholders( $xml_parser, $this->widget_instance_expander );
		$type_resolver = new Widget_Type_Resolver( $xml_parser, $widget_placeholders->get_tags() );
		$subtree_builder = new Subtree_Builder( $xml_parser );
		$element_config = $this->as_map( $input['element_config'] ?? [] );

		$dom = $xml_parser->parse( (string) ( $input['xml_structure'] ?? '' ) );
		if ( is_wp_error( $dom ) ) {
			return $dom;
		}

		$warnings = Warnings_Bag::make();

		$pro_features_discovery = $this->unique_by_message( array_merge(
			( new Pro_Elements_Remover( $xml_parser ) )->remove_and_collect_errors( $dom ),
			$widget_placeholders->remove_unavailable( $dom, $element_config, $warnings )
		) );

		[
			'configs' => $widget_configs,
			'unknown_tag_errors' => $unknown_widget_tag_errors,
		] = $type_resolver->collect_referenced_widget_configs( $dom );

		$validation_error = $this->validate_xml_before_apply(
			$dom,
			$xml_parser,
			$document_tree,
			$parent_id,
			$unknown_widget_tag_errors,
			$widget_placeholders->collect_missing_configuration_id_errors( $dom )
		);
		if ( $validation_error ) {
			return $validation_error;
		}

		$wrapping_result = $this->wrap_document_root_content( $dom, $widget_configs, $parent_id, $type_resolver, $xml_parser );
		if ( is_wp_error( $wrapping_result ) ) {
			return $wrapping_result;
		}

		$widget_configs = $wrapping_result['widget_configs'];
		$warnings->merge( $wrapping_result['warnings'] );

		$child_type_errors = $type_resolver->collect_child_type_and_required_child_errors( $dom, $widget_configs );
		if ( ! empty( $child_type_errors ) ) {
			return new \WP_Error(
				'elementor_invalid_child_type',
				implode( ' ', $child_type_errors ),
				[ 'status' => \WP_Http::BAD_REQUEST ]
			);
		}

		$this->reorder_menu_children( $dom, $xml_parser, $warnings );

		$subtrees = $subtree_builder->build( $dom, $widget_configs );
		if ( empty( $subtrees ) ) {
			return $pro_features_discovery[0] ?? $this->get_skipped_widgets_error( $warnings ) ?? new \WP_Error(
				'empty_composition',
				__( 'xml_structure did not contain any elements. Pass raw XML tags (e.g. <e-div-block configuration-id="..."></e-div-block>) — do not wrap the value in <![CDATA[...]]> or other text-only content.', 'elementor' ),
				[ 'status' => \WP_Http::BAD_REQUEST ]
			);
		}

		$index = $subtree_builder->index_by_config_id( $subtrees, $dom );

		$expansion_error = $widget_placeholders->expand( $index, $element_config, $this->collect_referenced_config_ids( $input ), $warnings );
		if ( $expansion_error ) {
			return $expansion_error;
		}

		Menu_Composition_Content::warn_unmatched_keys(
			$index,
			[
				'element_config' => $element_config,
				'style' => $this->as_map( $input['style'] ?? [] ),
				'classes' => $this->as_map( $input['classes'] ?? [] ),
			],
			$warnings
		);

		$widget_configs = $widget_placeholders->add_type_configs( $subtrees, $widget_configs, $type_resolver );

		$applied = $this->apply_inputs(
			$index,
			array_merge( $input, [ 'element_config' => $element_config ] ),
			$widget_configs,
			$type_resolver,
			$document,
			$this->get_surviving_tree( $document_tree, $parent_id, $mode )
		);
		if ( is_wp_error( $applied ) ) {
			return $applied;
		}
		$warnings->merge( $applied );

		$label = fn( array $node ) => $this->label_of( $node );
		$omitted = [];

		( new Menu_Composition_Content( $xml_parser ) )->hydrate( $subtrees, $dom, $warnings );

		$submenu = ( new Menu_Submenu_Reconciler() )->reconcile( $subtrees, null, $label );
		$subtrees = $this->apply_omissions( $submenu, $dom, $xml_parser, $warnings, $omitted );
		$this->sync_submenu_layers_to_dom( $submenu['changes'], $dom, $xml_parser );

		foreach ( $submenu['warnings'] as $warning ) {
			$warnings->add( $warning['code'], $warning['message'], '' !== $warning['element_id'] ? $warning['element_id'] : null );
		}

		$subtrees = $this->seed_empty_toggle_shells( $subtrees, $dom, $xml_parser );

		$menu_structure = Menu_Structure_Guard::sanitize( $subtrees, $label );
		$subtrees = $this->apply_omissions( $menu_structure, $dom, $xml_parser, $warnings, $omitted );

		$ancestors = Nesting_Guard::find_ancestor_chain( $document_tree, $parent_id );
		$ancestors_after_mode = $this->ancestors_after_mode( $ancestors, $mode );
		$into_menu = Menu_Structure_Guard::sanitize_into( $subtrees, $ancestors_after_mode, $label );
		$subtrees = $this->apply_omissions( $into_menu, $dom, $xml_parser, $warnings, $omitted );

		if ( Composition_Persister::MODE_REPLACE_CHILDREN === $mode ) {
			$replacement_problem = $this->replacement_problem( $ancestors, $subtrees );
			if ( null !== $replacement_problem ) {
				$omitted[] = $this->replacement_omission( $replacement_problem, $ancestors, $label );
				$warnings->add( Menu_Structure_Guard::CODE_ELEMENT_REMOVED, $replacement_problem, $parent_id );
				return [
					'elements' => [],
					'warnings' => $warnings,
					'omitted' => $omitted,
					'dom' => $dom,
					'xml_parser' => $xml_parser,
					'pro_features_discovery' => $pro_features_discovery,
					'replace_skipped' => true,
				];
			}
		}

		$nesting = Nesting_Guard::sanitize( $subtrees, $ancestors, [], $label );
		$subtrees = $this->apply_omissions( $nesting, $dom, $xml_parser, $warnings, $omitted );
		$subtrees = $this->seed_empty_toggle_states( $subtrees, $dom, $xml_parser, $warnings, $label );

		return [
			'elements' => $subtrees,
			'warnings' => $warnings,
			'omitted' => $omitted,
			'dom' => $dom,
			'xml_parser' => $xml_parser,
			'pro_features_discovery' => $pro_features_discovery,
		];
	}

	/**
	 * The appliers `compile()` runs on the built elements: element_config, editor_settings, classes, style (patched into
	 * each element's local style) and interactions. Elementor Pro's `elementor/manage-widget` calls it on a saved widget's
	 * parts (indexed with `Widget_Part_Index`) to change them in place, so it is a Core–Pro contract like `compile()`
	 * (pinned by `Test_Composition_Compiler_Contract`).
	 *
	 * @param array<string, array&> $index          Key => element reference, keyed like the input maps; the elements change in place.
	 * @param array                 $input          The `element_config`, `editor_settings`, `classes`, `style` and `interactions` maps.
	 * @param array                 $widget_configs Element type => its type config, for every element type in `$index`.
	 * @param Widget_Type_Resolver  $type_resolver
	 * @param ?Document             $document       Context for resolving dynamic values.
	 * @param array                 $document_tree  The tree the elements end up in, for the interaction checks.
	 *
	 * @return Warnings_Bag|\WP_Error
	 */
	public function apply_inputs( array &$index, array $input, array $widget_configs, Widget_Type_Resolver $type_resolver, ?Document $document = null, array $document_tree = [] ) {
		$warnings = Warnings_Bag::make();
		$variables_service = Css_Converter_Factory::create_variables_service();

		$config_applier = new Element_Config_Applier( $type_resolver, $this->get_plain_values_resolver() );
		$config_result = $config_applier->apply( $index, $this->as_map( $input['element_config'] ?? [] ), $widget_configs, $document );
		if ( $config_result['error'] ) {
			return $config_result['error'];
		}
		$warnings->merge( $config_result['warnings'] );

		$warnings->merge( $this->apply_editor_settings( $index, $this->as_map( $input['editor_settings'] ?? [] ) ) );

		$editor_global_classes = ! empty( $input['dry_run'] )
			? $this->as_map( $input['editor_global_classes'] ?? [] )
			: [];

		$class_applier = new Class_Applier( $this->create_global_classes_repository(), $editor_global_classes );
		$warnings->merge( $class_applier->apply( $index, $this->as_map( $input['classes'] ?? [] ) )['warnings'] );

		$style_applier = new Style_Applier( Css_Converter_Factory::create( $variables_service ), $this->get_active_breakpoints(), $variables_service );
		$warnings->merge( $style_applier->apply( $index, $this->as_map( $input['style'] ?? [] ), 'patch' )['warnings'] );
		Grid_Empty_Rows_Warnings::report( $index, $warnings );

		$warnings->merge( $this->apply_interactions( $index, $this->as_map( $input['interactions'] ?? [] ), $document_tree, $document )['warnings'] );

		return $warnings;
	}

	/**
	 * In replace_children mode the parent's current children are removed first, so replacements are checked against the result.
	 */
	private function ancestors_after_mode( array $ancestors, string $mode ): array {
		if ( Composition_Persister::MODE_REPLACE_CHILDREN !== $mode || empty( $ancestors ) ) {
			return $ancestors;
		}

		$parent_index = count( $ancestors ) - 1;
		$ancestors[ $parent_index ]['elements'] = [];

		return $ancestors;
	}

	private function replacement_problem( array $ancestors, array $subtrees ): ?string {
		if ( empty( $ancestors ) ) {
			return null;
		}

		$parent = end( $ancestors );

		return Menu_Structure_Guard::replacement_problem( $parent, $subtrees );
	}

	private function replacement_omission( string $reason, array $ancestors, callable $label ): array {
		$parent = end( $ancestors );

		return [
			'code' => Menu_Structure_Guard::CODE_ELEMENT_REMOVED,
			'kind' => Menu_Structure_Guard::KIND_INCOMPLETE_MENU,
			'element_id' => $label( $parent ),
			'element_type' => Nesting_Guard::get_type( $parent ),
			'action' => Menu_Structure_Guard::ACTION_ELEMENT_REMOVED,
			'reason' => $reason,
			'conflicts_with' => '',
			'path' => [],
		];
	}

	private function label_of( array $node ): string {
		$settings_name = Editor_Settings::read( $node )[ Editor_Settings::NAME ] ?? '';

		return (string) ( $node['id'] ?? $settings_name );
	}

	private function warning_element_id( array $entry ): ?string {
		return '' !== $entry['element_id'] ? $entry['element_id'] : null;
	}

	/**
	 * Applies a guard result: removes the left-out elements from the XML, warns about each, and collects the public report.
	 *
	 * @param array{nodes: array, omitted: array[]} $result
	 * @param \DOMDocument                          $dom
	 * @param Xml_Parser                            $xml_parser
	 * @param Warnings_Bag                          $warnings
	 * @param array[]                               $omitted Public report, appended to.
	 *
	 * @return array[] The sanitized subtrees.
	 */
	private function apply_omissions( array $result, \DOMDocument $dom, Xml_Parser $xml_parser, Warnings_Bag $warnings, array &$omitted ): array {
		$unsynced = $this->remove_omitted_from_dom( $dom, $xml_parser, $result['omitted'] );

		foreach ( $result['omitted'] as $entry ) {
			$warnings->add( $entry['code'], $entry['reason'], $this->warning_element_id( $entry ) );
			$omitted[] = $this->to_public_omitted( $entry );
		}

		foreach ( $unsynced as $entry ) {
			$warnings->add(
				'nesting_xml_not_synced',
				sprintf(
					'<%1$s> at position %2$s was left out of the saved page, but could not be matched in the XML, so resolved_xml may still show it. Use the saved page structure, not resolved_xml, for this element.',
					$entry['element_type'],
					implode( '.', $entry['path'] )
				),
				( '' !== $entry['element_id'] ? $entry['element_id'] : null )
			);
		}

		return $result['nodes'];
	}

	/**
	 * Mirrors the Submenu layers the reconciler added or removed in the XML, so ids still line up with the saved elements.
	 *
	 * @param array[] $changes
	 */
	private function sync_submenu_layers_to_dom( array $changes, \DOMDocument $dom, Xml_Parser $xml_parser ): void {
		$root = $xml_parser->get_root( $dom );

		foreach ( $changes as $change ) {
			$parent = $root;

			foreach ( $change['parent_path'] as $position ) {
				$parent = $parent ? ( $xml_parser->get_child_elements( $parent )[ $position ] ?? null ) : null;
			}

			if ( ! $parent ) {
				continue;
			}

			$sibling = $xml_parser->get_child_elements( $parent )[ $change['index'] ] ?? null;

			if ( Menu_Submenu_Reconciler::CHANGE_REMOVED === $change['kind'] ) {
				if ( $sibling ) {
					$xml_parser->remove_element( $sibling );
				}

				continue;
			}

			$added = $this->create_dom_element( $dom, $change['node'] );

			if ( $sibling ) {
				$parent->insertBefore( $added, $sibling );
			} else {
				$parent->appendChild( $added );
			}
		}
	}

	private function seed_empty_toggle_shells( array $nodes, \DOMDocument $dom, Xml_Parser $xml_parser ): array {
		$changes = [];
		$nodes = $this->seed_toggle_shells_in( $nodes, [], $changes );
		$this->sync_submenu_layers_to_dom( $changes, $dom, $xml_parser );

		return $nodes;
	}

	private function seed_toggle_shells_in( array $nodes, array $path, array &$changes ): array {
		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$node_path = array_merge( $path, [ $index ] );

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$nodes[ $index ]['elements'] = $this->seed_toggle_shells_in( $node['elements'], $node_path, $changes );
			}

			if ( Menu_Structure_Guard::TOGGLE !== Nesting_Guard::get_type( $node ) || ! empty( $node['elements'] ) ) {
				continue;
			}

			$shells = [];

			foreach ( [ Menu_Structure_Guard::TOGGLE_CLOSED, Menu_Structure_Guard::TOGGLE_OPEN ] as $position => $state ) {
				$shell = [
					'elType' => $state,
					'settings' => [],
					'elements' => [],
				];
				$shells[] = $shell;
				$changes[] = [
					'kind' => Menu_Submenu_Reconciler::CHANGE_ADDED,
					'parent_path' => $node_path,
					'index' => $position,
					'node' => $shell,
				];
			}

			$nodes[ $index ]['elements'] = $shells;
		}

		return $nodes;
	}

	private function seed_empty_toggle_states( array $nodes, \DOMDocument $dom, Xml_Parser $xml_parser, Warnings_Bag $warnings, callable $label ): array {
		$reconciler = new Menu_Submenu_Reconciler();
		$changes = [];

		$nodes = $this->seed_toggle_states_in( $nodes, [], $reconciler, $changes, $warnings, $label );
		$this->sync_submenu_layers_to_dom( $changes, $dom, $xml_parser );

		return $nodes;
	}

	/**
	 * @param array[]                 $nodes      Element nodes to seed.
	 * @param array                   $path       Path of the parent node.
	 * @param Menu_Submenu_Reconciler $reconciler Reconciler that owns the menu layers.
	 * @param array[]                 $changes    Added default icons, mirrored into the XML like reconciler changes.
	 * @param Warnings_Bag            $warnings   Warnings collected during the build.
	 * @param callable                $label      Resolves an element id for a warning.
	 *
	 * @return array[]
	 */
	private function seed_toggle_states_in( array $nodes, array $path, Menu_Submenu_Reconciler $reconciler, array &$changes, Warnings_Bag $warnings, callable $label ): array {
		foreach ( $nodes as $index => $node ) {
			if ( ! is_array( $node ) ) {
				continue;
			}

			$node_path = array_merge( $path, [ $index ] );

			if ( ! empty( $node['elements'] ) && is_array( $node['elements'] ) ) {
				$nodes[ $index ]['elements'] = $this->seed_toggle_states_in( $node['elements'], $node_path, $reconciler, $changes, $warnings, $label );
			}

			$type = Nesting_Guard::get_type( $node );
			if ( ! in_array( $type, [ Menu_Structure_Guard::TOGGLE_CLOSED, Menu_Structure_Guard::TOGGLE_OPEN ], true ) || ! empty( $node['elements'] ) ) {
				continue;
			}

			$icon_children = $reconciler->build_default_children( $type );
			if ( empty( $icon_children ) ) {
				continue;
			}

			$nodes[ $index ]['elements'] = $icon_children;

			foreach ( $icon_children as $position => $child ) {
				$changes[] = [
					'kind' => Menu_Submenu_Reconciler::CHANGE_ADDED,
					'parent_path' => $node_path,
					'index' => $position,
					'node' => $child,
				];
			}

			$element_id = $label( $node );
			$warnings->add(
				Menu_Structure_Guard::CODE_TOGGLE_ICON_ADDED,
				/* translators: %1$s: menu toggle element tag, e.g. e-menu-toggle-closed. */
				sprintf( __( 'The <%1$s> of a Menu had no icon, so the default icon was added.', 'elementor' ), $type ),
				'' !== $element_id ? $element_id : null
			);
		}

		return $nodes;
	}

	private function create_dom_element( \DOMDocument $dom, array $node ): \DOMElement {
		$element = $dom->createElement( Nesting_Guard::get_type( $node ) );

		foreach ( $node['elements'] ?? [] as $child ) {
			$element->appendChild( $this->create_dom_element( $dom, $child ) );
		}

		return $element;
	}

	private function reorder_menu_children( \DOMDocument $dom, Xml_Parser $xml_parser, Warnings_Bag $warnings ): void {
		$root = $xml_parser->get_root( $dom );

		if ( ! $root ) {
			return;
		}

		foreach ( array_merge( [ $root ], $xml_parser->iterate_all_descendants( $dom ) ) as $node ) {
			$tag = $xml_parser->get_tag_name( $node );

			if ( ! isset( Menu_Structure_Guard::CHILD_ORDER[ $tag ] ) ) {
				continue;
			}

			$children = $xml_parser->get_child_elements( $node );
			$child_tags = array_map( fn( \DOMElement $child ) => $xml_parser->get_tag_name( $child ), $children );
			$ranks = array_map( fn( string $child_tag ) => Menu_Structure_Guard::canonical_rank( $tag, $child_tag ), $child_tags );
			$positions = array_keys( $children );
			usort( $positions, fn( $a, $b ) => [ $ranks[ $a ], $a ] <=> [ $ranks[ $b ], $b ] );
			$sorted = array_map( fn( $position ) => $children[ $position ], $positions );

			if ( $sorted === $children ) {
				continue;
			}

			foreach ( $sorted as $child ) {
				$node->appendChild( $child );
			}

			$warnings->add(
				Menu_Structure_Guard::CODE_REORDERED,
				sprintf(
					'The children of <%1$s> were written in the wrong order and were reordered to %2$s.',
					$tag,
					implode( ', ', Menu_Structure_Guard::CHILD_ORDER[ $tag ] )
				),
				$xml_parser->get_configuration_id( $node )
			);
		}
	}

	private function to_public_omitted( array $entry ): array {
		unset( $entry['path'], $entry['kind'] );

		return $entry;
	}

	/**
	 * @return array[] Removed elements that could not be matched in the XML.
	 */
	private function remove_omitted_from_dom( \DOMDocument $dom, Xml_Parser $xml_parser, array $omitted ): array {
		$removals = array_values( array_filter( $omitted, fn( $entry ) => Nesting_Guard::ACTION_ELEMENT_REMOVED === $entry['action'] ) );
		$root = $xml_parser->get_root( $dom );

		if ( empty( $removals ) ) {
			return [];
		}

		if ( ! $root ) {
			return $removals;
		}

		usort( $removals, fn( $a, $b ) => $this->compare_paths_descending( $a['path'], $b['path'] ) );

		$unsynced = [];

		foreach ( $removals as $entry ) {
			$node = $root;

			foreach ( $entry['path'] as $index ) {
				$children = $xml_parser->get_child_elements( $node );
				$node = $children[ $index ] ?? null;

				if ( ! $node ) {
					break;
				}
			}

			if ( $node && $node !== $root && $xml_parser->get_tag_name( $node ) === $entry['element_type'] ) {
				$xml_parser->remove_element( $node );
				continue;
			}

			$unsynced[] = $entry;
		}

		return $unsynced;
	}

	private function compare_paths_descending( array $a, array $b ): int {
		foreach ( $a as $position => $value ) {
			if ( ! isset( $b[ $position ] ) ) {
				return -1;
			}

			if ( $value !== $b[ $position ] ) {
				return $b[ $position ] <=> $value;
			}
		}

		return count( $b ) <=> count( $a );
	}

	/**
	 * @param \DOMDocument $dom
	 * @param Xml_Parser   $xml_parser
	 * @param array        $document_tree
	 * @param string       $parent_id
	 * @param string[]     $unknown_widget_tag_errors
	 * @param string[]     $missing_configuration_id_errors
	 *
	 * @return \WP_Error|null
	 */
	private function validate_xml_before_apply(
		\DOMDocument $dom,
		Xml_Parser $xml_parser,
		array $document_tree,
		string $parent_id,
		array $unknown_widget_tag_errors,
		array $missing_configuration_id_errors
	) {
		$errors = array_merge(
			$this->tag_errors( 'elementor_duplicate_configuration_id', $xml_parser->collect_duplicate_configuration_id_errors( $dom ) ),
			$this->tag_errors( 'elementor_missing_configuration_id', $missing_configuration_id_errors ),
			$this->tag_errors( 'elementor_invalid_form_structure', ( new Form_Structure_Validator( $xml_parser ) )->collect_errors( $dom, $document_tree, $parent_id ) ),
			$this->tag_errors( 'elementor_unknown_type', $unknown_widget_tag_errors ),
			$this->tag_errors( Closed_Structure::ERROR_CODE, $this->collect_closed_parent_errors( $document_tree, $parent_id ) ),
		);

		if ( empty( $errors ) ) {
			return null;
		}

		$status = [ 'status' => \WP_Http::BAD_REQUEST ];
		$joined = implode( ' ', array_column( $errors, 'message' ) );

		$aggregated = new \WP_Error( $errors[0]['code'], $joined, $status );
		foreach ( array_slice( $errors, 1 ) as $error ) {
			$aggregated->add( $error['code'], $error['message'], $status );
		}

		return $aggregated;
	}

	/**
	 * @return string[]
	 */
	private function collect_closed_parent_errors( array $document_tree, string $parent_id ): array {
		$closed_structure = $this->closed_structure ?? Composite_Widgets_Module::get_active_closed_structure();

		if ( ! $closed_structure || ! $closed_structure->is_insertion_locked( $document_tree, $parent_id ) ) {
			return [];
		}

		return [ $closed_structure->target_error_message( $parent_id ) ];
	}

	/**
	 * @param string   $code     Error code to tag each message with.
	 * @param string[] $messages List of error messages.
	 *
	 * @return array<int, array{code: string, message: string}>
	 */
	private function tag_errors( string $code, array $messages ): array {
		return array_map(
			fn ( $message ) => [
				'code' => $code,
				'message' => $message,
			],
			$messages
		);
	}

	private function wrap_document_root_content(
		\DOMDocument $dom,
		array $widget_configs,
		string $parent_id,
		Widget_Type_Resolver $type_resolver,
		Xml_Parser $xml_parser
	) {
		$unwrapped = [
			'widget_configs' => $widget_configs,
			'warnings' => Warnings_Bag::make(),
		];

		if ( self::DEFAULT_PARENT_ID !== $parent_id ) {
			return $unwrapped;
		}

		$root = $xml_parser->get_root( $dom );
		if ( ! $root ) {
			return $unwrapped;
		}

		$root_children = $xml_parser->get_child_elements( $root );
		$has_widget = false;
		foreach ( $root_children as $child ) {
			$tag = $xml_parser->get_tag_name( $child );
			$config = $widget_configs[ $tag ] ?? [];

			if ( 'widget' !== ( $config['elType'] ?? null ) ) {
				continue;
			}

			$has_widget = true;
			break;
		}

		if ( ! $has_widget ) {
			return $unwrapped;
		}

		$wrapper_tag = $this->resolve_document_root_wrapper();
		$wrapper_config = $type_resolver->resolve_type_config( $wrapper_tag );
		if ( is_wp_error( $wrapper_config ) ) {
			return $wrapper_config;
		}

		$widget_configs[ $wrapper_tag ] = $wrapper_config;

		$wrapper = $dom->createElement( $wrapper_tag );
		$root->appendChild( $wrapper );

		foreach ( $root_children as $child ) {
			$wrapper->appendChild( $child );
		}

		return [
			'widget_configs' => $widget_configs,
			'warnings' => Warnings_Bag::make()->add(
				'root_auto_wrapped',
				sprintf(
					/* translators: %s: wrapper element tag */
					__( 'Direct document-root content was wrapped in a %s element.', 'elementor' ),
					$wrapper_tag
				)
			),
		];
	}

	private function resolve_document_root_wrapper(): string {
		if ( Widget_Context_Helper::is_v3_supported( self::DOCUMENT_ROOT_V3_WRAPPER ) ) {
			return self::DOCUMENT_ROOT_V3_WRAPPER;
		}

		return self::DOCUMENT_ROOT_WRAPPER;
	}

	/**
	 * @param array<string, array&>               $index           Index of subtree refs.
	 * @param array<string, array<string, mixed>> $editor_settings Per-config-id editor-only fields.
	 */
	private function apply_editor_settings( array $index, array $editor_settings ): Warnings_Bag {
		$warnings = Warnings_Bag::make();

		foreach ( $editor_settings as $config_id => $values ) {
			if ( ! isset( $index[ $config_id ] ) ) {
				continue;
			}

			Editor_Settings::apply(
				$index[ $config_id ],
				$this->as_map( $values ),
				(string) $config_id,
				$warnings,
				[ Editor_Settings::NAME => self::NAME_COMES_FROM_CONFIGURATION_ID_HINT ]
			);
		}

		return $warnings;
	}

	/**
	 * @param \WP_Error[] $errors
	 *
	 * @return \WP_Error[]
	 */
	private function unique_by_message( array $errors ): array {
		$unique = [];

		foreach ( $errors as $error ) {
			$unique[ $error->get_error_message() ] = $error;
		}

		return array_values( $unique );
	}

	private function get_skipped_widgets_error( Warnings_Bag $warnings ): ?\WP_Error {
		$skipped = array_filter(
			$warnings->all(),
			fn ( array $warning ) => Widget_Instance_Expander::NOT_INSERTABLE_WARNING === $warning['code']
		);

		if ( empty( $skipped ) ) {
			return null;
		}

		return new \WP_Error(
			Widget_Instance_Expander::NOT_INSERTABLE_ERROR_CODE,
			implode( ' ', array_column( $skipped, 'message' ) ),
			[ 'status' => \WP_Http::BAD_REQUEST ]
		);
	}

	/**
	 * @return string[]
	 */
	private function collect_referenced_config_ids( array $input ): array {
		$referenced = [];

		foreach ( [ 'element_config', 'editor_settings', 'style', 'classes', 'interactions' ] as $map_key ) {
			$referenced = array_merge( $referenced, array_map( 'strval', array_keys( $this->as_map( $input[ $map_key ] ?? [] ) ) ) );
		}

		return $referenced;
	}

	private function as_map( $value ): array {
		if ( is_object( $value ) ) {
			$value = (array) $value;
		}

		return is_array( $value ) ? $value : [];
	}

	private function get_active_breakpoints(): array {
		return array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() );
	}

	private function get_plain_values_resolver(): Plain_Values_Resolver {
		return AtomicWidgetsModule::instance()->get_settings_plain_values_resolver();
	}

	private function get_surviving_tree( array $document_tree, string $parent_id, string $mode ): array {
		if ( self::MODE_REPLACE_CHILDREN !== $mode ) {
			return $document_tree;
		}

		if ( self::DEFAULT_PARENT_ID === $parent_id ) {
			return [];
		}

		return array_map(
			function ( $element ) use ( $parent_id ) {
				if ( ! is_array( $element ) ) {
					return $element;
				}

				if ( ( $element['id'] ?? null ) === $parent_id ) {
					$element['elements'] = [];
				} elseif ( is_array( $element['elements'] ?? null ) ) {
					$element['elements'] = $this->get_surviving_tree( $element['elements'], $parent_id, self::MODE_REPLACE_CHILDREN );
				}

				return $element;
			},
			$document_tree
		);
	}

	/**
	 * @param array<string, array&>            $index
	 * @param array<string, array<int, array>> $interactions
	 * @param array                            $document_tree
	 *
	 * @return array{error: null, warnings: Warnings_Bag}
	 */
	private function apply_interactions( array &$index, array $interactions, array $document_tree, ?Document $document = null ): array {
		if ( empty( $interactions ) ) {
			return [
				'error' => null,
				'warnings' => Warnings_Bag::make(),
			];
		}

		if ( ! Plugin::$instance->experiments->is_feature_active( Interactions_Module::EXPERIMENT_NAME ) ) {
			return [
				'error' => null,
				'warnings' => Warnings_Bag::make()->add(
					'interactions_experiment_off',
					__( 'Interactions experiment is not active. Interactions were not applied.', 'elementor' )
				),
			];
		}

		$stored_code_effects = $document instanceof Document ? fn() => Stored_Code_Effect_Interactions::collect( $document ) : [];
		$applier = new Interactions_Applier( $this->get_plain_values_resolver(), null, null, null, $stored_code_effects );

		return $applier->apply( $index, $interactions, $document_tree );
	}

	private function create_global_classes_repository(): Global_Classes_Repository {
		$kit = Plugin::$instance->kits_manager->get_active_kit();

		return Global_Classes_Repository::make( $kit );
	}
}
