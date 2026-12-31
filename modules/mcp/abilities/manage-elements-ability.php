<?php

namespace Elementor\Modules\Mcp\Abilities;

use Elementor\Core\Base\Document;
use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\AtomicWidgets\CssConverter\Converter_Registry_Factory;
use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
use Elementor\Modules\AtomicWidgets\CssConverter\Expander_Registry_Factory;
use Elementor\Modules\AtomicWidgets\CssConverter\Metrics\Null_Failure_Reporter;
use Elementor\Modules\AtomicWidgets\CssConverter\Variable_Prop_Value_Transformer;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Values_Resolver;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Structure_Guard;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Submenu_Reconciler;
use Elementor\Modules\AtomicWidgets\Utils\Nesting_Guard;
use Elementor\Modules\Components\Components_Repository;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Item_Insert;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Root_Update;
use Elementor\Modules\CompositeWidgets\Module as Composite_Widgets_Module;
use Elementor\Modules\GlobalClasses\Global_Classes_Repository;
use Elementor\Modules\GlobalClasses\Utils\Atomic_Elements_Utils;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Stored_Code_Effects;
use Elementor\Modules\Mcp\Abilities\Appliers\Class_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Component_Instance_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Element_Config_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Interactions_Applier;
use Elementor\Modules\Mcp\Abilities\Appliers\Style_Applier;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Form_Structure_Validator;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Widget_Type_Resolver;
use Elementor\Modules\Mcp\Abilities\Build_Composition\Xml_Parser;
use Elementor\Modules\Mcp\Abilities\Utils\Bulk_Operations_Result;
use Elementor\Modules\Mcp\Abilities\Utils\Document_Mutation_Links;
use Elementor\Modules\Mcp\Abilities\Utils\Document_Mutation_Save;
use Elementor\Modules\Mcp\Abilities\Utils\Document_Revision_Snapshots;
use Elementor\Modules\Mcp\Abilities\Utils\Editor_Settings;
use Elementor\Modules\Mcp\Abilities\Utils\Tool_Performance_Metrics;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Context_Helper;
use Elementor\Modules\Mcp\Events\Mcp_Event_Dispatcher;
use Elementor\Modules\Mcp\Utils\Editor_Sync_State;
use Elementor\Modules\Variables\Module as Variables_Module;
use Elementor\Modules\Variables\Services\Batch_Operations\Batch_Processor;
use Elementor\Modules\Variables\Services\Variables_Service;
use Elementor\Modules\Variables\Storage\Variables_Repository;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Manage_Elements_Ability extends Abstract_Ability {

	const MAX_BATCH_SIZE = 50;

	private ?Document_Mutator $mutator;
	private ?Closed_Structure $closed_structure;
	private ?Widgets_Definitions_Registry $widget_registry;

	public function __construct( ?Document_Mutator $mutator = null, ?Closed_Structure $closed_structure = null, ?Widgets_Definitions_Registry $widget_registry = null ) {
		$this->mutator = $mutator;
		$this->closed_structure = $closed_structure;
		$this->widget_registry = $widget_registry;
	}

	protected function get_ability_id(): string {
		return 'elementor/manage-elements';
	}

	protected function get_definition(): Ability_Definition {
		return new Ability_Definition(
			__( 'Manage Elements', 'elementor' ),
			__( 'Bulk surgical edits on existing V4 (atomic) elements in a document (up to 50 operations applied to a single document tree, saved once). V4 elements and the V3 widgets elementor/list-widget-schemas lists can be operation targets. V3 widgets whose elementor/get-widget-schemas response has `style_targets`: settings follow that schema; style is written per target, where bare declarations style `default_style_target`, other targets use alias blocks such as `dropdown { }` or `pointer:hover { }` with only the states that target lists, and any other selector is dropped; a value the widget cannot store for a target is written to the widget\'s custom CSS when Elementor Pro is active, otherwise it is skipped with a warning. Other V3 targets return elementor_v3_not_supported per-op and must be edited directly in the Elementor editor. new_parent_id on action=move may reference either V3 or V4 containers. An update whose only change is editor_settings (for example renaming a layer) is also accepted on any V3 element. Each operation: action=update merges partial plain settings, editor-only fields via editor_settings (layer name, decorative), plain-CSS string style (with pseudo-state and breakpoint support; breakpoints use @media (--mobile) syntax — NOT pixel queries), global class labels, native-shape interactions, and on composite widget roots, widget presets and widget-level settings via widget: { presets, settings } (unspecified keys stay; null resets to default); action=delete removes the element; action=move re-parents it under new_parent_id at optional index; action=duplicate clones the element (with fresh ids and its own local styles) right after the source; element_id in the result is the source, new_element_id is the copy, so use new_element_id to edit the copy; action=add_item adds an item at the end of a composite widget\'s repeater (element_id is the widget root, repeater is the repeater id), also when the list is empty, and returns it as new_element_id. Every warning is fixable except custom_css_fallback, which needs no action: one field was skipped or adjusted and the rest of the update was saved. Correct only that field (see warning_details config_id and code). Do not treat the skip as unsupported. An error means that operation was not saved. WARNING: This tool performs a read-modify-write on the current document. Do NOT use element IDs obtained from a prior get-page-structure read if build-composition was called in between — use only IDs from the build-composition resolved_xml response to avoid silently overwriting its changes.', 'elementor' ),
			'elementor',
			[
				'type' => 'object',
				'required' => [ 'status', 'results', 'post_id', 'edit_url' ],
				'properties' => [
					'status' => [ 'type' => 'string' ],
					'results' => [
						'type' => 'array',
						'items' => [
							'type' => 'object',
							'properties' => [
								'element_id' => [
									'type' => 'string',
									'description' => 'The element the operation targeted. For action=duplicate this is the source element.',
								],
								'new_element_id' => [
									'type' => 'string',
									'description' => 'Only for action=duplicate and action=add_item: the id of the new copy or item. Use it to edit the copy instead of the source.',
								],
								'linked_items' => [
									'type' => 'array',
									'description' => 'Items of the repeaters linked to this item\'s repeater ("follows") that the operation also added, duplicated, moved or deleted. Don\'t repeat the operation on them.',
									'items' => [
										'type' => 'object',
										'properties' => [
											'repeater' => [ 'type' => 'string' ],
											'element_id' => [ 'type' => 'string' ],
											'new_element_id' => [ 'type' => 'string' ],
										],
									],
								],
								'warnings' => [
									'type' => 'array',
									'items' => [ 'type' => 'string' ],
								],
								'warning_details' => Warnings_Bag::get_details_schema(),
								'omitted' => Warnings_Bag::get_omitted_schema(),
							],
						],
					],
					'post_id' => [ 'type' => 'integer' ],
					'edit_url' => [
						'type' => 'string',
						'format' => 'uri',
						'description' => 'Elementor editor URL for the document. Share with the user when they need a link (they must be logged into WordPress as an editor). To self-validate the render, call elementor/create-preview-link.',
					],
					'version' => [ 'type' => 'string' ],
					'staged' => Document_Mutation_Links::staged_schema_property(),
					'undo_revision_id' => Document_Mutation_Links::undo_revision_id_schema_property(),
					'llm_instructions' => Document_Mutation_Links::llm_instructions_schema_property(),
				],
			],
			[
				'annotations' => [
					'readonly' => false,
					'idempotent' => false,
					'destructive' => false,
				],
				'mutates_page' => true,
			],
			fn() => current_user_can( 'edit_posts' ),
			[
				'type' => 'object',
				'required' => [ 'post_id', 'operations' ],
				'properties' => [
					'post_id' => [ 'type' => 'integer' ],
					'operations' => [
						'type' => 'array',
						'description' => 'Bulk operations (1–50) applied in order to a single document tree, saved once at the end. Partial success is supported: failed ops return per-op errors while sibling valid ops still apply.',
						'items' => [
							'type' => 'object',
							'required' => [ 'action', 'element_id' ],
							'properties' => [
								'action' => [
									'type' => 'string',
									'enum' => [ 'update', 'delete', 'move', 'duplicate', Widget_Item_Insert::ACTION ],
								],
								'element_id' => [ 'type' => 'string' ],
								'settings' => [
									'type' => 'object',
									'description' => 'update only: partial plain settings map merged onto existing settings. Set a top-level key to null to remove it from the element\'s settings (subject to widget schema validation).',
								],
								'editor_settings' => [
									'type' => 'object',
									'description' => 'update only: editor-only fields, kept separate from settings. `name` renames the layer in the Structure panel (works on V3 and V4 elements, including V3 elements that cannot be edited otherwise; empty string clears it). `decorative` (boolean) is supported on e-div-block, e-flexbox and e-grid only. Never use settings.title to rename a layer (title on e-heading is the visible text). See the editor_settings section of elementor/get-widget-schemas.',
								],
								'style' => [
									'type' => 'string',
									'description' => 'update only: plain CSS string. Supports &:hover/&:focus/&:active nesting (plus &:current/&:current-ancestor/&:expanded on e-menu-item) and @media(--breakpoint) blocks (e.g. @media(--mobile)). Merged with existing local style variants. Use style_apply_mode to control merge behaviour.',
								],
								'style_apply_mode' => [
									'type' => 'string',
									'enum' => [ 'patch', 'replace' ],
									'default' => 'patch',
									'description' => 'patch (default): merge incoming style variants with existing. replace: discard existing variants for the breakpoints present in style, then write new ones; breakpoints absent from style are kept, so send an empty block (e.g. @media(--mobile) { }) to clear one. Pass an empty string with replace to wipe all local style variants. V3 widgets: replace clears every style setting the widget exposes, on all breakpoints, before writing style.',
								],
								'classes' => [
									'type' => 'array',
									'items' => [ 'type' => 'string' ],
									'description' => 'update only: global class labels to attach (prepended to existing). Pass an empty array [] to remove all global classes from the element (local styles are preserved).',
								],
								'interactions' => [
									'type' => 'array',
									'items' => [ 'type' => 'object' ],
									'description' => 'update only: array of interaction items in the native shape. Replaces existing interactions on the element; send [] to clear. Read elementor://interactions/schema for the full shape. Before writing a code effect, follow the code_effect description in that schema.',
								],
								'widget' => [
									'type' => 'object',
									'description' => 'update only, composite widget roots only: update a placed widget\'s presets and/or widget-level settings without changing its parts or local styles. Unspecified keys stay as they are; set a key to null to reset it to its default.',
									'properties' => [
										'presets' => [
											'type' => 'object',
											'description' => 'Map of preset id to option id (or null to reset to default). Read preset and option ids from elementor://composite-widgets, or with elementor/list-widgets and widget_id for a copy of an archived widget.',
										],
										'settings' => [
											'type' => 'object',
											'description' => 'Map of widget setting key to plain value (or null to reset to default). Read setting keys and schemas from elementor://composite-widgets.',
										],
									],
								],
								Widget_Item_Insert::REPEATER_KEY => [
									'type' => 'string',
									'description' => 'add_item only: the id of the repeater to add an item to, from the widget\'s "repeaters" in elementor://composite-widgets. The item starts with the widget\'s default content; to reorder it, use move on new_element_id.',
								],
								'new_parent_id' => [
									'type' => 'string',
									'description' => "move only: target parent id or 'document' for root.",
								],
								'index' => [
									'type' => [ 'integer', 'null' ],
									'description' => 'move only: insertion index within new_parent_id (null = append).',
								],
							],
						],
					],
				],
			]
		);
	}

	public function execute( $input = [] ) {
		$started_at = hrtime( true );
		$input      = is_array( $input ) ? $input : [];
		$post_id    = isset( $input['post_id'] ) ? (int) $input['post_id'] : 0;
		$operations = $input['operations'] ?? null;

		if ( empty( $input['post_id'] ) ) {
			$error = $this->bad_request( __( 'post_id is required.', 'elementor' ) );
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error );
			return $error;
		}

		if ( ! is_array( $operations ) ) {
			$error = $this->bad_request( __( 'operations array is required.', 'elementor' ) );
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error );
			return $error;
		}

		if ( empty( $operations ) ) {
			$error = $this->bad_request( __( 'operations must not be empty.', 'elementor' ) );
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error );
			return $error;
		}

		if ( count( $operations ) > self::MAX_BATCH_SIZE ) {
			$error = new \WP_Error(
				'batch_size_exceeded',
				sprintf(
					/* translators: %d: maximum operations per request */
					__( 'Maximum %d operations per request.', 'elementor' ),
					self::MAX_BATCH_SIZE
				),
				[
					'status' => \WP_Http::BAD_REQUEST,
					'max_allowed' => self::MAX_BATCH_SIZE,
				]
			);
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error, $operations );
			return $error;
		}

		if ( ! current_user_can( 'edit_post', $post_id ) ) {
			$error = new \WP_Error(
				'elementor_forbidden',
				__( 'You do not have permission to edit this post.', 'elementor' ),
				[ 'status' => \WP_Http::FORBIDDEN ]
			);
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error, $operations );
			return $error;
		}

		$document = $this->resolve_document( $post_id );
		if ( is_wp_error( $document ) ) {
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $document, $operations );
			return $document;
		}

		if ( ! $document->is_editable_by_current_user() ) {
			$error = new \WP_Error(
				'elementor_forbidden',
				__( 'You do not have permission to edit this post.', 'elementor' ),
				[ 'status' => \WP_Http::FORBIDDEN ]
			);
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, null, $error, $operations );
			return $error;
		}

		return $this->handle_bulk( $document, $operations, $started_at );
	}

	private function handle_bulk( Document $document, array $operations, int $started_at ): array {
		$results             = new Bulk_Operations_Result();
		$tree                = $this->get_tree( $document );
		$any_change          = false;
		$pending_events      = [];
		$all_warnings        = Warnings_Bag::make();
		$class_attachments   = 0;
		$interactions_count  = 0;

		foreach ( $operations as $index => $operation ) {
			$index = (int) $index;

			if ( ! is_array( $operation ) ) {
				$results->add_error( $index, '', 'invalid_input', __( 'Invalid operation.', 'elementor' ) );
				continue;
			}

			$action = $operation['action'] ?? '';
			$element_id = $operation['element_id'] ?? '';

			if ( ! is_string( $element_id ) || '' === $element_id ) {
				$results->add_error( $index, $action, 'invalid_input', __( 'element_id is required.', 'elementor' ) );
				continue;
			}

			$outcome = $this->apply_operation( $document, $tree, $action, $element_id, $operation );

			if ( is_wp_error( $outcome ) ) {
				$results->add_error( $index, $action, $outcome->get_error_code(), $outcome->get_error_message() );
				continue;
			}

			$tree = $outcome['tree'];
			$any_change = $any_change || empty( $outcome['no_change'] );

			$results->add_success(
				$index,
				$action,
				$outcome['warnings']->add_to_response( $this->build_operation_success_fields( $action, $element_id, $outcome ) )
			);

			$all_warnings->merge( $outcome['warnings'] );
			$class_attachments  += count( $outcome['event_metadata']['applied_classes'] ?? [] );
			$interactions_count += count( $outcome['event_metadata']['interactions_events'] ?? [] );

			if ( ! empty( $outcome['event_metadata'] ) ) {
				$pending_events[] = [ 'action' => $action ] + $outcome['event_metadata'];
			}
		}

		$response            = $results->to_array();
		$response['post_id'] = (int) $document->get_main_id();
		$post_id             = (int) $document->get_main_id();

		if ( ! $any_change ) {
			$response['staged'] = Document_Mutation_Save::is_staged( $document );
			$response = $this->with_edit_url( $response, $document );
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, $document, null, $operations, $response, $all_warnings->codes(), $class_attachments, $interactions_count );
			return $response;
		}

		$undo_point = Document_Revision_Snapshots::capture( $document, $this->get_id() );
		$save_result = Document_Mutation_Save::elements_preserving_live_status( $this->get_mutator(), $document, $tree );
		if ( is_wp_error( $save_result ) ) {
			$response['status'] = 'error';
			$response['save_error'] = $save_result->get_error_message();
			$response = $this->with_edit_url( $response, $document );
			$this->emit_mcp_manage_elements_executed( $started_at, $post_id, $document, $save_result, $operations, $response, $all_warnings->codes(), 0, 0 );
			return $response;
		}

		Plugin::$instance->files_manager->clear_cache();

		$this->emit_update_events( $pending_events, $tree );

		$saved_post = $save_result->get_post();
		$response['version'] = $saved_post ? $saved_post->post_modified_gmt : current_time( 'mysql', true );
		$response['staged'] = Document_Mutation_Save::is_staged( $save_result );
		$response = $this->with_edit_url( $response, $document );

		if ( $response['staged'] ) {
			$response['llm_instructions'] = Document_Mutation_Links::staged_write_instructions( $save_result );
		}

		if ( $undo_point ) {
			$undo_point->commit();
			$response = $undo_point->add_to_response( $response );
		}

		$this->emit_mcp_manage_elements_executed( $started_at, $post_id, $document, null, $operations, $response, $all_warnings->codes(), $class_attachments, $interactions_count );
		return Editor_Sync_State::add_open_editor_notice( $response, $post_id );
	}

	private function with_edit_url( array $response, Document $document ): array {
		$response['edit_url'] = $document->get_edit_url();

		return $response;
	}

	private function apply_operation( Document $document, array $tree, string $action, string $element_id, array $operation ) {
		if ( $this->is_editor_settings_only_update( $action, $operation ) ) {
			return $this->apply_editor_settings_only( $tree, $element_id, $this->as_map( $operation['editor_settings'] ) );
		}

		$v3_error = $this->reject_v3_target( $tree, $element_id );
		if ( $v3_error ) {
			return $v3_error;
		}

		$closed_structure_error = $this->reject_closed_structure_edit( $tree, $action, $element_id, $operation );
		if ( $closed_structure_error ) {
			return $closed_structure_error;
		}

		switch ( $action ) {
			case 'update':
				return $this->apply_update( $document, $tree, $element_id, $operation );
			case 'delete':
			case 'move':
			case 'duplicate':
				return $this->apply_structure_edit( $tree, $action, $element_id, $operation );
			case Widget_Item_Insert::ACTION:
				return $this->apply_add_item( $tree, $element_id, $operation );
			default:
				return new \WP_Error(
					'invalid_input',
					sprintf(
						/* translators: %s: action name */
						__( 'Unknown action: %s.', 'elementor' ),
						$action
					)
				);
		}
	}

	private function is_editor_settings_only_update( string $action, array $operation ): bool {
		return 'update' === $action
			&& ! empty( $this->as_map( $operation['editor_settings'] ?? [] ) )
			&& empty( $this->as_map( $operation['settings'] ?? [] ) )
			&& ! isset( $operation['style'] )
			&& ! array_key_exists( 'classes', $operation )
			&& null === ( $operation['interactions'] ?? null )
			&& ! array_key_exists( 'widget', $operation );
	}

	private function reject_v3_target( array $tree, string $element_id ): ?\WP_Error {
		$node = $this->get_mutator()->find_by_id( $tree, $element_id );
		if ( null === $node ) {
			return null;
		}

		$type = $node['widgetType'] ?? $node['elType'] ?? null;
		if ( ! is_string( $type ) || '' === $type ) {
			return null;
		}

		if ( Widget_Context_Helper::is_v3_supported( $type ) ) {
			return null;
		}

		$instance = Atomic_Elements_Utils::get_element_instance( $type );
		if ( $instance && Atomic_Elements_Utils::is_atomic_element( $instance ) ) {
			return null;
		}

		return new \WP_Error(
			'elementor_v3_not_supported',
			__( 'Legacy V3 element cannot be modified through this MCP. Edit V3 elements directly in the Elementor editor.', 'elementor' ),
			[
				'status' => \WP_Http::BAD_REQUEST,
				'element_id' => $element_id,
				'version' => 'v3',
			]
		);
	}

	private function reject_closed_structure_edit( array $tree, string $action, string $element_id, array $operation ): ?\WP_Error {
		$closed_structure = $this->get_closed_structure();

		if ( ! $closed_structure || in_array( $action, [ 'update', Widget_Item_Insert::ACTION ], true ) ) {
			return null;
		}

		$new_parent_id = $operation['new_parent_id'] ?? null;

		if ( $closed_structure->is_element_locked( $tree, $element_id ) ) {
			return $closed_structure->get_structure_edit_error( $tree, $action, $element_id, is_string( $new_parent_id ) ? $new_parent_id : null );
		}

		if ( 'move' === $action && is_string( $new_parent_id ) && $closed_structure->is_insertion_locked( $tree, $new_parent_id ) ) {
			return $closed_structure->target_error( $new_parent_id );
		}

		return null;
	}

	/**
	 * A repeater item changes together with its paired items in the repeaters linked to its own, or not at all.
	 */
	private function apply_structure_edit( array $tree, string $action, string $element_id, array $operation ) {
		$outcome = $this->apply_single_structure_edit( $tree, $action, $element_id, $operation );
		$closed_structure = $this->get_closed_structure();

		if ( ! $closed_structure || is_wp_error( $outcome ) || ! empty( $outcome['no_change'] ) ) {
			return $outcome;
		}

		foreach ( $closed_structure->get_linked_item_ids( $tree, $element_id ) as $repeater_id => $linked_id ) {
			$linked_operation = 'move' === $action
				? $closed_structure->get_linked_item_move( $outcome['tree'], $element_id, $linked_id ) ?? []
				: [];
			$linked_outcome = $this->apply_single_structure_edit( $outcome['tree'], $action, $linked_id, $linked_operation );

			if ( is_wp_error( $linked_outcome ) ) {
				return $linked_outcome;
			}

			if ( ! empty( $linked_outcome['no_change'] ) ) {
				return array_merge( $linked_outcome, [ 'tree' => $tree ] );
			}

			$outcome = $this->merge_linked_outcome( $outcome, $linked_outcome, (string) $repeater_id, $linked_id );
		}

		return $outcome;
	}

	private function apply_single_structure_edit( array $tree, string $action, string $element_id, array $operation ) {
		switch ( $action ) {
			case 'delete':
				return $this->apply_delete( $tree, $element_id );
			case 'move':
				return $this->apply_move( $tree, $element_id, $operation );
			default:
				return $this->apply_duplicate( $tree, $element_id );
		}
	}

	private function merge_linked_outcome( array $outcome, array $linked_outcome, string $repeater_id, string $linked_id ): array {
		$linked_item = [
			'repeater' => $repeater_id,
			'element_id' => $linked_id,
		];

		if ( isset( $linked_outcome['new_element_id'] ) ) {
			$linked_item['new_element_id'] = $linked_outcome['new_element_id'];
			$outcome['event_metadata'] = array_merge_recursive( $outcome['event_metadata'], $linked_outcome['event_metadata'] );
		}

		$outcome['tree'] = $linked_outcome['tree'];
		$outcome['warnings']->merge( $linked_outcome['warnings'] );
		$outcome['omitted'] = array_merge( $outcome['omitted'] ?? [], $linked_outcome['omitted'] ?? [] );
		$outcome['linked_items'][] = $linked_item;

		return $outcome;
	}

	private function apply_delete( array $tree, string $element_id ) {
		$skipped = $this->skip_for_menu_structure( $tree, $element_id, 'delete' );
		if ( $skipped ) {
			return $skipped;
		}

		$removed_element = $this->get_mutator()->find_by_id( $tree, $element_id );
		$new_tree = $this->get_mutator()->remove( $tree, $element_id );
		if ( is_wp_error( $new_tree ) ) {
			return $this->to_public_error( $new_tree );
		}

		return [
			'tree' => $new_tree,
			'warnings' => ( new Interactions_Applier( $this->get_plain_values_resolver() ) )->warn_about_removed_element( $removed_element ?? [], $tree ),
		];
	}

	private function apply_duplicate( array $tree, string $element_id ) {
		$skipped = $this->skip_for_menu_structure( $tree, $element_id, 'duplicate' );
		if ( $skipped ) {
			return $skipped;
		}

		$duplicate_result = $this->get_mutator()->duplicate( $tree, $element_id );
		if ( is_wp_error( $duplicate_result ) ) {
			return $this->to_public_error( $duplicate_result );
		}

		return $this->finish_insert( $tree, $duplicate_result['tree'], [ (string) $duplicate_result['new_element_id'] ] );
	}

	private function apply_add_item( array $tree, string $element_id, array $operation ) {
		$new_tree = $tree;
		$index = $this->get_mutator()->build_ref_index( $new_tree, $element_id );

		if ( empty( $index ) ) {
			return new \WP_Error( 'elementor_not_found', __( 'Element not found.', 'elementor' ) );
		}

		$added = Widget_Item_Insert::apply(
			$index[ $element_id ],
			$element_id,
			$operation[ Widget_Item_Insert::REPEATER_KEY ] ?? null,
			$this->get_widget_registry()
		);

		if ( is_wp_error( $added ) ) {
			return $added;
		}

		$outcome = $this->finish_insert( $tree, $new_tree, array_merge( [ $added['new_item_id'] ], array_values( $added['linked_item_ids'] ) ) );

		if ( is_wp_error( $outcome ) || ! empty( $outcome['no_change'] ) ) {
			return $outcome;
		}

		foreach ( $added['linked_item_ids'] as $repeater_id => $linked_id ) {
			$outcome['linked_items'][] = [
				'repeater' => (string) $repeater_id,
				'new_element_id' => $linked_id,
			];
		}

		return $outcome;
	}

	/**
	 * @param array    $tree
	 * @param array    $new_tree
	 * @param string[] $new_element_ids The inserted element first, then the ones inserted with it.
	 */
	private function finish_insert( array $tree, array $new_tree, array $new_element_ids ) {
		$form_structure_error = $this->reject_new_single_instance_violations( $tree, $new_tree );
		if ( $form_structure_error ) {
			return $form_structure_error;
		}

		$nesting = $this->sanitize_nesting( $tree, $new_tree );

		$omitted_ids = array_filter( $new_element_ids, fn ( string $id ) => ! Nesting_Guard::contains_element( $nesting['tree'], $id ) );

		if ( ! empty( $omitted_ids ) ) {
			return [
				'tree' => $tree,
				'warnings' => $this->build_nesting_warnings( $nesting['omitted'] ),
				'omitted' => $nesting['omitted'],
				'no_change' => true,
			];
		}

		$submenu = ( new Menu_Submenu_Reconciler( null, null, fn( array $element ) => $this->get_mutator()->regenerate_ids( $element ) ) )
			->reconcile( $nesting['tree'], null, null, $new_element_ids[0] );

		$warnings = $this->build_nesting_warnings( array_merge( $nesting['omitted'], $submenu['omitted'] ) );

		foreach ( $submenu['warnings'] as $warning ) {
			$warnings->add( $warning['code'], $warning['message'], $warning['element_id'] );
		}

		return [
			'tree' => $submenu['nodes'],
			'warnings' => $warnings,
			'omitted' => array_merge( $nesting['omitted'], $submenu['omitted'] ),
			'new_element_id' => $new_element_ids[0],
			'event_metadata' => [
				'inserted_element_types' => array_merge( ...array_map(
					fn ( string $id ) => $this->collect_element_types( $this->get_mutator()->find_by_id( $new_tree, $id ) ?? [] ),
					$new_element_ids
				) ),
			],
		];
	}

	private function build_operation_success_fields( string $action, string $element_id, array $outcome ): array {
		$fields = [ 'element_id' => $element_id ];

		if ( array_key_exists( 'new_element_id', $outcome ) ) {
			$fields['new_element_id'] = $outcome['new_element_id'];
		}

		if ( ! empty( $outcome['linked_items'] ) ) {
			$fields['linked_items'] = $outcome['linked_items'];
		}

		if ( ! empty( $outcome['omitted'] ) ) {
			$fields['omitted'] = $this->to_public_omitted( $outcome['omitted'] );
		}

		return $fields;
	}

	private function collect_element_types( array $node ): array {
		$types = [];
		$stack = [ $node ];

		while ( ! empty( $stack ) ) {
			$current = array_pop( $stack );
			$type    = $current['widgetType'] ?? $current['elType'] ?? '';

			if ( '' !== $type ) {
				$types[] = $type;
			}

			foreach ( $current['elements'] ?? [] as $child ) {
				$stack[] = $child;
			}
		}

		return $types;
	}

	private function apply_move( array $tree, string $element_id, array $operation ) {
		$new_parent_id = $operation['new_parent_id'] ?? '';
		if ( ! is_string( $new_parent_id ) || '' === $new_parent_id ) {
			return new \WP_Error( 'invalid_input', __( 'new_parent_id is required for action=move.', 'elementor' ) );
		}

		$skipped = $this->skip_for_menu_structure( $tree, $element_id, 'move', $new_parent_id );
		if ( $skipped ) {
			return $skipped;
		}

		$index = array_key_exists( 'index', $operation ) && null !== $operation['index'] ? (int) $operation['index'] : null;

		$new_tree = $this->get_mutator()->move( $tree, $element_id, $new_parent_id, $index );
		if ( is_wp_error( $new_tree ) ) {
			return $this->to_public_error( $new_tree );
		}

		$form_structure_error = $this->reject_new_single_instance_violations( $tree, $new_tree );
		if ( $form_structure_error ) {
			return $form_structure_error;
		}

		$nesting = $this->sanitize_nesting( $tree, $new_tree );

		if ( ! empty( $nesting['omitted'] ) ) {
			$skipped = $this->build_skipped_move_entry( $tree, $element_id, $nesting['omitted'] );

			return [
				'tree' => $tree,
				'warnings' => $this->build_nesting_warnings( [ $skipped ] ),
				'omitted' => [ $skipped ],
				'no_change' => true,
			];
		}

		return [
			'tree' => $new_tree,
			'warnings' => Warnings_Bag::make(),
		];
	}

	private function sanitize_nesting( array $tree_before, array $tree_after, array $touched_ids = [] ): array {
		$result = Nesting_Guard::sanitize( $tree_after, [], Nesting_Guard::collect_violation_keys( $tree_before ), null, $touched_ids );

		return [
			'tree' => $result['nodes'],
			'omitted' => $result['omitted'],
		];
	}

	private function build_nesting_warnings( array $omitted ): Warnings_Bag {
		$warnings = Warnings_Bag::make();

		foreach ( $omitted as $entry ) {
			$warnings->add( $entry['code'], $entry['reason'], '' !== $entry['element_id'] ? $entry['element_id'] : null );
		}

		return $warnings;
	}

	private function skip_for_menu_structure( array $tree, string $element_id, string $operation, string $new_parent_id = '' ): ?array {
		$protection = Menu_Structure_Guard::protection_for( $tree, $element_id, $operation, $new_parent_id );

		if ( ! $protection ) {
			return null;
		}

		$target = $this->get_mutator()->find_by_id( $tree, $element_id );
		$entry = [
			'code' => Menu_Structure_Guard::CODE_OPERATION_SKIPPED,
			'element_id' => $element_id,
			'element_type' => is_array( $target ) ? Nesting_Guard::get_type( $target ) : '',
			'action' => $operation . '_skipped',
			'reason' => $protection['reason'],
			'conflicts_with' => $protection['conflicts_with'],
		];

		return [
			'tree' => $tree,
			'warnings' => $this->build_nesting_warnings( [ $entry ] ),
			'omitted' => [ $entry ],
			'no_change' => true,
		];
	}

	private function build_skipped_move_entry( array $tree, string $element_id, array $omitted ): array {
		$moved = $this->get_mutator()->find_by_id( $tree, $element_id );

		$element_type = is_array( $moved ) ? (string) ( $moved['widgetType'] ?? $moved['elType'] ?? '' ) : '';
		$intro = __( 'The move was skipped and the element stays where it was, because it would have created invalid nesting.', 'elementor' );
		$reasons = implode( ' ', array_column( $omitted, 'reason' ) );
		$reason = $intro . ' ' . $reasons;
		$conflicts = implode( ', ', array_unique( array_column( $omitted, 'conflicts_with' ) ) );

		return [
			'code' => Nesting_Guard::CODE_MOVE_SKIPPED,
			'element_id' => $element_id,
			'element_type' => $element_type,
			'action' => Menu_Structure_Guard::ACTION_MOVE_SKIPPED,
			'reason' => $reason,
			'conflicts_with' => $conflicts,
		];
	}

	private function to_public_omitted( array $omitted ): array {
		return array_map(
			function ( array $entry ) {
				unset( $entry['path'], $entry['kind'] );

				return $entry;
			},
			$omitted
		);
	}

	private function reject_new_single_instance_violations( array $tree_before, array $tree_after ): ?\WP_Error {
		$validator = new Form_Structure_Validator();

		foreach ( Form_Structure_Validator::SINGLE_INSTANCE_ELEMENT_TYPES as $type => $plural_label ) {
			$new_violation_count = $this->count_new_single_instance_violations(
				$validator->collect_form_element_counts( $tree_before, $type ),
				$validator->collect_form_element_counts( $tree_after, $type )
			);

			if ( 0 === $new_violation_count ) {
				continue;
			}

			$message = 1 === $new_violation_count
				? '<e-form> would have multiple ' . $plural_label . ' — only 1 is allowed per form.'
				: $new_violation_count . ' forms would have multiple ' . $plural_label . ' — only 1 is allowed per form.';

			return new \WP_Error(
				'elementor_invalid_form_structure',
				$message,
				[ 'status' => \WP_Http::BAD_REQUEST ]
			);
		}

		return null;
	}

	private function count_new_single_instance_violations( array $counts_before, array $counts_after ): int {
		$new_violation_count = 0;

		foreach ( $counts_after as $form_id => $count_after ) {
			if ( $count_after <= 1 ) {
				continue;
			}

			$count_before = $counts_before[ $form_id ] ?? 0;
			if ( $count_after > $count_before ) {
				++$new_violation_count;
			}
		}

		return $new_violation_count;
	}

	private function apply_update( Document $document, array $tree, string $element_id, array $operation ) {
		$settings = $this->as_map( $operation['settings'] ?? [] );
		$editor_settings = $this->as_map( $operation['editor_settings'] ?? [] );
		$style = $operation['style'] ?? null;
		$has_style = isset( $operation['style'] );
		$has_classes = array_key_exists( 'classes', $operation );
		$classes = $has_classes ? $operation['classes'] : null;
		$interactions = $operation['interactions'] ?? null;
		$has_widget = array_key_exists( 'widget', $operation );

		$has_change = ! empty( $settings ) || ! empty( $editor_settings ) || $has_style || $has_classes || null !== $interactions || $has_widget;
		if ( ! $has_change ) {
			return new \WP_Error( 'invalid_input', __( 'update requires at least one of settings, editor_settings, style, classes, interactions, or widget.', 'elementor' ) );
		}

		$style_apply_mode = $operation['style_apply_mode'] ?? 'patch';
		if ( ! in_array( $style_apply_mode, [ 'patch', 'replace' ], true ) ) {
			return new \WP_Error( 'invalid_input', __( 'style_apply_mode must be "patch" or "replace".', 'elementor' ) );
		}

		if ( null === $this->get_mutator()->find_by_id( $tree, $element_id ) ) {
			return new \WP_Error( 'elementor_not_found', __( 'Element not found.', 'elementor' ) );
		}

		$tree_before = $tree;

		$index = $this->get_mutator()->build_ref_index( $tree, $element_id );
		if ( empty( $index ) ) {
			return new \WP_Error( 'elementor_not_found', __( 'Element not found.', 'elementor' ) );
		}

		$node_snapshot = $index[ $element_id ];
		$element_type = $node_snapshot['widgetType'] ?? $node_snapshot['elType'] ?? null;
		if ( ! $element_type ) {
			return new \WP_Error( 'invalid_input', __( 'Element has no resolvable type.', 'elementor' ) );
		}

		$xml_parser = new Xml_Parser();
		$type_resolver = new Widget_Type_Resolver( $xml_parser );
		$widget_config = $type_resolver->resolve_type_config( $element_type );
		if ( is_wp_error( $widget_config ) ) {
			return $widget_config;
		}
		$widget_configs = [ $element_type => $widget_config ];

		$variables_service    = $this->create_variables_service();
		$warnings             = Warnings_Bag::make();
		$applied_classes      = [];
		$variable_connections = [];
		$interactions_events  = [];

		if ( null !== $interactions ) {
			if ( ! is_array( $interactions ) ) {
				$warnings->add(
					'interaction_invalid',
					'Interactions must be an array of interaction items.',
					$element_id
				);
			} elseif ( ! Plugin::$instance->experiments->is_feature_active( Interactions_Module::EXPERIMENT_NAME ) ) {
				return new \WP_Error(
					'elementor_invalid_interactions',
					__( 'Interactions experiment is not active. Interactions were not applied.', 'elementor' ),
					[ 'status' => \WP_Http::BAD_REQUEST ]
				);
			} else {
				$previous_items = $node_snapshot['interactions']['items'] ?? [];

				$interactions_applier = new Interactions_Applier(
					$this->get_plain_values_resolver(),
					null,
					null,
					null,
					fn() => Stored_Code_Effects::collect( $document )
				);
				$warnings->merge( $interactions_applier->apply( $index, [ $element_id => $interactions ], $tree )['warnings'] );

				$interactions_events = $this->build_interactions_events( (string) $element_type, $previous_items, $interactions );
			}
		}

		if ( ! empty( $settings ) ) {
			if ( Element_Config_Applier::COMPONENT_INSTANCE_WIDGET_TYPE === $element_type ) {
				$component_applier = new Component_Instance_Applier( new Components_Repository(), $this->get_plain_values_resolver() );
				$component_error = $component_applier->apply_partial( $index, [ $element_id => $settings ], $document );
				$component_warnings = $component_applier->consume_warnings();
				if ( $component_error ) {
					return $component_error;
				}
				$warnings->merge( $component_warnings );
			} else {
				$config_applier = new Element_Config_Applier( $type_resolver, $this->get_plain_values_resolver() );
				$config_result = $config_applier->apply(
					$index,
					[ $element_id => $settings ],
					$widget_configs,
					$document
				);
				if ( $config_result['error'] ) {
					return $config_result['error'];
				}
				$warnings->merge( $config_result['warnings'] );
			}
		}

		if ( $has_widget ) {
			$widget_result = Widget_Root_Update::apply(
				$index[ $element_id ],
				$this->as_map( $operation['widget'] ),
				$element_id,
				$this->get_widget_registry(),
				$this->get_plain_values_resolver()
			);
			if ( $widget_result['error'] ) {
				return $widget_result['error'];
			}
			$warnings->merge( $widget_result['warnings'] );
		}

		if ( ! empty( $editor_settings ) ) {
			Editor_Settings::apply( $index[ $element_id ], $editor_settings, $element_id, $warnings );
		}

		if ( $has_classes ) {
			if ( ! is_array( $classes ) ) {
				$warnings->add(
					'unknown_global_class',
					'classes must be an array of global class labels.',
					$element_id
				);
			} else {
				$class_applier = new Class_Applier( $this->create_global_classes_repository() );
				$warnings->merge( $class_applier->apply( $index, [ $element_id => $classes ] )['warnings'] );
				$applied_classes = $classes;
			}
		}

		if ( $has_style ) {
			$style_applier = new Style_Applier( $this->create_css_converter( $variables_service ), $this->get_active_breakpoints(), $variables_service );
			$style_result = $style_applier->apply( $index, [ $element_id => $style ], $style_apply_mode );
			$warnings->merge( $style_result['warnings'] );
			$variable_connections = $style_result['variable_connections'][ $element_id ] ?? [];
		}

		$submenu = ( new Menu_Submenu_Reconciler( null, null, fn( array $element ) => $this->get_mutator()->regenerate_ids( $element ) ) )
			->reconcile( $tree, $tree_before, null, $element_id );
		$tree = $submenu['nodes'];
		$warnings->merge( $this->build_nesting_warnings( $submenu['omitted'] ) );

		foreach ( $submenu['warnings'] as $warning ) {
			$warnings->add( $warning['code'], $warning['message'], $warning['element_id'] );
		}

		$nesting = $this->sanitize_nesting( $tree_before, $tree, [ $element_id ] );
		$tree = $nesting['tree'];
		$warnings->merge( $this->build_nesting_warnings( $nesting['omitted'] ) );

		return [
			'tree'           => $tree,
			'warnings'       => $warnings,
			'omitted'        => array_merge( $submenu['omitted'], $nesting['omitted'] ),
			'event_metadata' => [
				'element_id'           => $element_id,
				'element_type'         => (string) $element_type,
				'applied_classes'      => $applied_classes,
				'variable_connections' => $variable_connections,
				'interactions_events'  => $interactions_events,
			],
		];
	}

	private function apply_editor_settings_only( array $tree, string $element_id, array $editor_settings ) {
		$index = $this->get_mutator()->build_ref_index( $tree, $element_id );
		if ( empty( $index ) ) {
			return new \WP_Error( 'elementor_not_found', __( 'Element not found.', 'elementor' ) );
		}

		$warnings = Warnings_Bag::make();

		Editor_Settings::apply( $index[ $element_id ], $editor_settings, $element_id, $warnings );

		return [
			'tree' => $tree,
			'warnings' => $warnings,
		];
	}

	protected function build_interactions_events( string $element_type, array $previous_items, array $new_items ): array {
		if ( [] === $new_items ) {
			return [
				[
					'event_name' => 'interactions_cleared',
					'payload'    => [
						'affected_element_type' => $element_type,
						'target_value'          => count( $previous_items ),
					],
				],
			];
		}

		$previous_by_id = [];
		foreach ( $previous_items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}

			$id = $this->extract_interaction_id( $item );
			if ( null !== $id ) {
				$previous_by_id[ $id ] = true;
			}
		}

		$events = [];

		foreach ( $new_items as $item ) {
			if ( ! is_array( $item ) ) {
				continue;
			}

			$id            = $item['interaction_id'] ?? '';
			$is_update     = is_string( $id ) && '' !== $id && isset( $previous_by_id[ $id ] );
			$event_name    = $is_update ? 'interaction_updated' : 'interaction_created';

			$events[] = [
				'event_name' => $event_name,
				'payload'    => [
					'affected_element_type' => $element_type,
					'interaction_trigger'   => $this->stringify_interaction_field( $item['trigger'] ?? '' ),
					'interaction_effect'    => $this->stringify_interaction_field( $item['animation'] ?? '' ),
				],
			];
		}

		return $events;
	}

	private function extract_interaction_id( array $item ): ?string {
		if ( isset( $item['interaction_id'] ) && is_string( $item['interaction_id'] ) && '' !== $item['interaction_id'] ) {
			return $item['interaction_id'];
		}

		$nested = $item['value']['interaction_id']['value'] ?? $item['interaction_id']['value'] ?? null;

		if ( is_string( $nested ) && '' !== $nested ) {
			return $nested;
		}

		return null;
	}

	private function stringify_interaction_field( $value ): string {
		if ( is_string( $value ) ) {
			return $value;
		}

		if ( is_array( $value ) ) {
			if ( isset( $value['effect'] ) && is_string( $value['effect'] ) ) {
				return $value['effect'];
			}

			$nested_effect = $value['value']['effect']['value'] ?? $value['effect']['value'] ?? null;
			if ( is_string( $nested_effect ) && '' !== $nested_effect ) {
				return $nested_effect;
			}

			if ( isset( $value['value'] ) && ( is_string( $value['value'] ) || is_numeric( $value['value'] ) ) ) {
				return (string) $value['value'];
			}
			if ( isset( $value['$$type'] ) && is_string( $value['$$type'] ) ) {
				return (string) $value['$$type'];
			}
		}

		return '';
	}

	private function resolve_document( int $post_id ) {
		$document = Plugin::$instance->documents->get_doc_or_auto_save( $post_id, get_current_user_id() )
			?? Plugin::$instance->documents->get( $post_id );

		if ( ! $document ) {
			return new \WP_Error(
				'elementor_not_found',
				__( 'Post not found.', 'elementor' ),
				[ 'status' => \WP_Http::NOT_FOUND ]
			);
		}

		return $document;
	}

	private function get_tree( Document $document ): array {
		$tree = $document->get_elements_data();

		return is_array( $tree ) ? $tree : [];
	}

	private function to_public_error( \WP_Error $error ): \WP_Error {
		$data = $error->get_error_data();
		$status = is_array( $data ) && isset( $data['status'] ) ? $data['status'] : \WP_Http::NOT_FOUND;

		if ( \WP_Http::NOT_FOUND === $status ) {
			return new \WP_Error( 'elementor_not_found', $error->get_error_message(), [ 'status' => $status ] );
		}

		return $error;
	}

	private function bad_request( string $message ): \WP_Error {
		return new \WP_Error( 'invalid_input', $message, [ 'status' => \WP_Http::BAD_REQUEST ] );
	}

	private function as_map( $value ): array {
		if ( is_object( $value ) ) {
			$value = (array) $value;
		}

		return is_array( $value ) ? $value : [];
	}

	private function get_mutator(): Document_Mutator {
		return $this->mutator ?? Document_Mutator::instance();
	}

	private function get_closed_structure(): ?Closed_Structure {
		return $this->closed_structure ?? Composite_Widgets_Module::get_active_closed_structure();
	}

	private function get_widget_registry(): ?Widgets_Definitions_Registry {
		return $this->widget_registry ?? Composite_Widgets_Module::get_active_registry();
	}

	private function create_global_classes_repository(): Global_Classes_Repository {
		$kit = Plugin::$instance->kits_manager->get_active_kit();

		return Global_Classes_Repository::make( $kit );
	}

	private function create_css_converter( ?Variables_Service $variables_service ): Css_Converter {
		$variable_transformer = $variables_service
			? new Variable_Prop_Value_Transformer( $variables_service )
			: null;

		return new Css_Converter(
			Converter_Registry_Factory::create( $variables_service ),
			new Null_Failure_Reporter(),
			Expander_Registry_Factory::create( $variables_service ),
			$variable_transformer
		);
	}

	private function create_variables_service(): ?Variables_Service {
		if ( ! $this->is_variables_active() ) {
			return null;
		}

		$kit = Plugin::$instance->kits_manager->get_active_kit();
		if ( ! $kit ) {
			return null;
		}

		return new Variables_Service(
			new Variables_Repository( $kit ),
			new Batch_Processor()
		);
	}

	private function get_plain_values_resolver(): Plain_Values_Resolver {
		return AtomicWidgetsModule::instance()->get_settings_plain_values_resolver();
	}

	private function is_variables_active(): bool {
		$experiments = Plugin::$instance->experiments;

		return $experiments->is_feature_active( Variables_Module::EXPERIMENT_NAME )
			&& $experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME );
	}

	private function get_active_breakpoints(): array {
		return array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() );
	}

	private function emit_update_events( array $pending_events, array $tree ): void {
		if ( empty( $pending_events ) ) {
			return;
		}

		$all_labels   = $this->create_global_classes_repository()->all_labels();
		$class_counts = $this->count_class_usage_in_tree( $tree );

		foreach ( $pending_events as $meta ) {
			$action = $meta['action'] ?? '';

			if ( in_array( $action, [ 'duplicate', Widget_Item_Insert::ACTION ], true ) ) {
				foreach ( $meta['inserted_element_types'] ?? [] as $element_name ) {
					Mcp_Event_Dispatcher::emit( 'element_added', [
						'element_name' => $element_name,
					] );
				}
				continue;
			}

			$element_type = $meta['element_type'] ?? '';

			foreach ( $meta['applied_classes'] ?? [] as $label ) {
				$class_id = array_search( $label, $all_labels, true );

				if ( false === $class_id ) {
					continue;
				}

				Mcp_Event_Dispatcher::emit( 'class_applied', [
					'target_name'                 => 'apply_class',
					'id'                          => (string) $class_id,
					'name'                        => $label,
					'affected_element_type'       => $element_type,
					'total_instances_after_apply' => $class_counts[ $class_id ] ?? 0,
				] );
			}

			foreach ( $meta['variable_connections'] as $connection ) {
				Mcp_Event_Dispatcher::emit( 'variable_connected', [
					'id'           => $connection['variable_id'],
					'var_type'     => $connection['var_type'],
					'control_path' => $connection['control_path'],
				] );
			}

			foreach ( $meta['interactions_events'] ?? [] as $ie ) {
				Mcp_Event_Dispatcher::emit( $ie['event_name'], $ie['payload'] );
			}
		}
	}

	private function count_class_usage_in_tree( array $tree ): array {
		$counts = [];
		$this->walk_tree_for_class_counts( $tree, $counts );
		return $counts;
	}

	private function walk_tree_for_class_counts( array $elements, array &$counts ): void {
		foreach ( $elements as $element ) {
			$class_values = $element['settings']['classes']['value'] ?? [];

			if ( is_array( $class_values ) ) {
				foreach ( $class_values as $class_id ) {
					if ( is_string( $class_id ) && ! str_starts_with( $class_id, Style_Applier::LOCAL_STYLE_ID_PREFIX ) ) {
						$counts[ $class_id ] = ( $counts[ $class_id ] ?? 0 ) + 1;
					}
				}
			}

			if ( ! empty( $element['elements'] ) ) {
				$this->walk_tree_for_class_counts( $element['elements'], $counts );
			}
		}
	}

	private function emit_mcp_manage_elements_executed(
		int $started_at,
		int $post_id,
		?Document $document = null,
		?\WP_Error $top_level_error = null,
		array $operations = [],
		array $response = [],
		array $warning_codes = [],
		int $class_attachments = 0,
		int $interactions_count = 0
	): void {
		$duration_ms = Tool_Performance_Metrics::duration_ms_since( $started_at );

		[ 'status' => $status, 'error_code' => $error_code ] = Tool_Performance_Metrics::resolve_status( $response, $top_level_error );

		$failed_results = array_filter( $response['results'] ?? [], fn( $r ) => 'error' === ( $r['status'] ?? '' ) );
		$failed_count   = count( $failed_results );
		$failed_codes   = array_values( array_unique( array_column( $failed_results, 'code' ) ) );

		$ops_count  = count( $operations );
		$by_action  = [];
		foreach ( $operations as $op ) {
			$action = $op['action'] ?? '';
			if ( is_string( $action ) && '' !== $action ) {
				$by_action[ $action ] = ( $by_action[ $action ] ?? 0 ) + 1;
			}
		}

		$dominant_action = '';
		if ( ! empty( $by_action ) ) {
			arsort( $by_action );
			$dominant_action = (string) array_key_first( $by_action );
		}

		$payload = [
			'tool_name'                  => $this->get_ability_id(),
			'status'                     => $status,
			'duration_ms'                => $duration_ms,
			'post_id'                    => $post_id,
			'action'                     => $dominant_action,
			'operations_count'           => $ops_count,
			'operations_by_type'         => $by_action,
			'failed_operations_count'    => $failed_count,
			'failed_operation_codes'     => $failed_codes,
			'class_attachments_count'    => $class_attachments,
			'interactions_applied_count' => $interactions_count,
			'warning_count'              => count( array_unique( $warning_codes ) ),
			'warning_types'              => array_values( array_unique( $warning_codes ) ),
		];

		if ( null !== $document ) {
			$payload['document_type'] = $document->get_name();
		}

		if ( null !== $error_code ) {
			$payload['error_code'] = $error_code;
		}

		Mcp_Event_Dispatcher::emit( 'mcp_manage_elements_executed', $payload );
	}
}
