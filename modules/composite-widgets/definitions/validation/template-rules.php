<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Template_Rules {
	const ALLOWED_PART_TYPES_FILTER = 'elementor/composite-widgets/allowed-part-types';
	const DEFAULT_ALLOWED_PART_TYPES = [
		'e-flexbox',
		'e-div-block',
		'e-grid',
		'e-heading',
		'e-paragraph',
		'e-button',
		'e-image',
		'e-svg',
		'e-divider',
		'e-self-hosted-video',
	];
	const WIDGET_EL_TYPE = 'widget';
	const TEMPLATE_PATH = 'template';
	const EL_TYPE_KEY = 'elType';
	const WIDGET_TYPE_KEY = 'widgetType';
	const FORBIDDEN_NODE_KEYS = [ 'id', Widget_Markers::WIDGET_KEY ];
	const STYLES_KEY = 'styles';
	const EDITOR_SETTINGS_KEY = 'editor_settings';
	const EDITOR_TITLE_KEY = 'title';
	const EDITOR_DECORATIVE_KEY = 'decorative';
	const SLOT_PART_SUFFIX = ':slot';
	/**
	 * The editor-only fields a template node may carry: its layer name and the decorative flag. Insert
	 * copies them onto each part, so a rename on one copy stays on that copy.
	 */
	const TEMPLATE_EDITOR_SETTINGS_KEYS = [ self::EDITOR_TITLE_KEY, self::EDITOR_DECORATIVE_KEY ];
	/**
	 * The keys a template node may have (`templateNode` in the schema), for providers that build a
	 * template from saved elements.
	 */
	const TEMPLATE_NODE_KEYS = [
		self::EL_TYPE_KEY,
		self::WIDGET_TYPE_KEY,
		Widget_Markers::PART_KEY,
		Widget_Markers::SLOT_KEY,
		Widget_Markers::REMOVED_KEY,
		'settings',
		self::EDITOR_SETTINGS_KEY,
		Template_Interactions::KEY,
		'elements',
	];

	private Variable_References $variable_references;
	private Template_Interactions_Rules $interactions_rules;
	private Parse_Errors $errors;

	/** @var array<string, array{path: string, schema: array, is_slot: bool, is_removed: bool}> */
	private array $parts = [];

	/** @var array<string, string> Repeater container part => item part */
	private array $repeater_items = [];

	/** @var array<string, string[]> Item part => the parts of its first template item */
	private array $first_item_parts = [];
	private array $allowed_types = [];
	private bool $forbids_globals = true;
	private bool $is_inside_slot = false;
	private bool $is_inside_item = false;

	public function __construct( Variable_References $variable_references, Template_Interactions_Rules $interactions_rules ) {
		$this->variable_references = $variable_references;
		$this->interactions_rules = $interactions_rules;
	}

	/**
	 * @return array<string, array{path: string, schema: array, is_slot: bool, is_removed: bool}> Part name => where it is, its element's props schema, whether it's a slot, and whether new widgets start without it.
	 */
	public function validate( array $definition, Parse_Errors $errors ): array {
		$this->errors = $errors;
		$this->parts = [];
		$this->repeater_items = Repeaters::get_items_by_container( $definition );
		$this->first_item_parts = [];
		$this->allowed_types = self::get_allowed_types();
		$this->forbids_globals = Widget_Definition::SOURCE_CODE === $definition['source'];
		$this->is_inside_slot = false;
		$this->is_inside_item = false;

		$this->validate_node( $definition['template'], self::TEMPLATE_PATH, true );
		$this->validate_prototypes( $definition );

		return $this->parts;
	}

	/**
	 * A prototype is an item template: same node rules, rooted at the item part, with the parts of the template's items.
	 * Without template items, the prototype's parts are the ones fields can target.
	 */
	private function validate_prototypes( array $definition ): void {
		foreach ( Repeaters::get_entries( $definition ) as $index => $entry ) {
			if ( ! array_key_exists( Repeaters::PROTOTYPE_KEY, $entry ) ) {
				continue;
			}

			$path = "general.{$index}." . Repeaters::PROTOTYPE_KEY;
			$prototype = $entry[ Repeaters::PROTOTYPE_KEY ];
			$item_part = $entry[ Repeaters::ITEM_KEY ];

			if ( ! is_array( $prototype ) || ( $prototype[ Widget_Markers::PART_KEY ] ?? null ) !== $item_part ) {
				$this->errors->add( $path, Definition_Error_Codes::REPEATER_PROTOTYPE_INVALID );
				continue;
			}

			$first_item_parts = $this->first_item_parts[ $item_part ] ?? null;
			$prototype_parts = $this->in_item_scope( fn () => $this->validate_node( $prototype, $path, null === $first_item_parts ) );

			if ( null !== $first_item_parts && ! $this->have_same_parts( $first_item_parts, $prototype_parts ) ) {
				$this->errors->add( $path, Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH );
			}
		}
	}

	/**
	 * @return string[] Part names in the node's subtree, with a suffix on slots, used to compare repeater items.
	 */
	private function validate_node( $node, string $path, bool $indexes_parts ): array {
		if ( ! is_array( $node ) || ! empty( array_intersect_key( $node, array_flip( self::FORBIDDEN_NODE_KEYS ) ) ) ) {
			$this->errors->add( $path, Definition_Error_Codes::TEMPLATE_NODE_INVALID );
			return [];
		}

		$schema = $this->get_props_schema( $node, $path );
		$part = $this->validate_part_name( $node, $path );
		$is_slot = $this->validate_slot( $node, $path, $part );
		$part = $this->drop_part_inside_slot( $path, $part );
		$is_removed = $this->validate_removed( $node, $path, $part );

		if ( null !== $part && $indexes_parts ) {
			$this->index_part( $part, $path, $schema, $is_slot, $is_removed );
		}

		if ( null !== $schema ) {
			$this->validate_settings( $node, $path, $schema );
		}

		if ( array_key_exists( self::STYLES_KEY, $node ) ) {
			$this->errors->add( "{$path}." . self::STYLES_KEY, Definition_Error_Codes::TEMPLATE_STYLE_INVALID );
		}

		if ( array_key_exists( self::EDITOR_SETTINGS_KEY, $node ) ) {
			$this->validate_editor_settings( $node, $path );
		}

		$this->interactions_rules->validate( $node, $path, $this->errors );

		if ( $this->forbids_globals ) {
			$this->validate_no_global_references( $node, $path );
		}

		$parts = null !== $part ? [ $is_slot ? $part . self::SLOT_PART_SUFFIX : $part ] : [];
		$children_parts = $this->in_slot_scope(
			$is_slot,
			fn () => $this->validate_children( $node, $path, $part, $indexes_parts )
		);

		return array_merge( $parts, $children_parts );
	}

	private function validate_slot( array $node, string $path, ?string $part ): bool {
		if ( ! array_key_exists( Widget_Markers::SLOT_KEY, $node ) ) {
			return false;
		}

		if ( ! $this->can_be_slot( $node, $path, $part ) ) {
			$this->errors->add( "{$path}.slot", Definition_Error_Codes::SLOT_INVALID );
			return false;
		}

		return true;
	}

	private function can_be_slot( array $node, string $path, ?string $part ): bool {
		$is_enabled = Widget_Markers::sanitize_slot( $node[ Widget_Markers::SLOT_KEY ] );
		$is_named_part = null !== $part;
		$is_below_root = self::TEMPLATE_PATH !== $path;
		$is_container = self::WIDGET_EL_TYPE !== ( $node[ self::EL_TYPE_KEY ] ?? null );

		return $is_enabled && $is_named_part && $is_below_root && $is_container;
	}

	/**
	 * Whether a field can remove the part is checked with the fields (`Fields_Rules`).
	 */
	private function validate_removed( array $node, string $path, ?string $part ): bool {
		if ( ! array_key_exists( Widget_Markers::REMOVED_KEY, $node ) ) {
			return false;
		}

		$is_enabled = true === $node[ Widget_Markers::REMOVED_KEY ];
		$is_below_root = self::TEMPLATE_PATH !== $path;

		if ( ! $is_enabled || null === $part || ! $is_below_root ) {
			$this->errors->add( "{$path}." . Widget_Markers::REMOVED_KEY, Definition_Error_Codes::REMOVED_PART_INVALID );
			return false;
		}

		return true;
	}

	private function drop_part_inside_slot( string $path, ?string $part ): ?string {
		if ( null === $part || ! $this->is_inside_slot ) {
			return $part;
		}

		$this->errors->add( "{$path}.part", Definition_Error_Codes::SLOT_CONTENT_PART );

		return null;
	}

	/**
	 * @return string[]
	 */
	private function in_slot_scope( bool $opens_slot, callable $validate ): array {
		$was_inside_slot = $this->is_inside_slot;
		$this->is_inside_slot = $was_inside_slot || $opens_slot;

		try {
			return $validate();
		} finally {
			$this->is_inside_slot = $was_inside_slot;
		}
	}

	private function validate_children( array $node, string $path, ?string $part, bool $indexes_parts ): array {
		$children = $node['elements'] ?? [];

		if ( ! is_array( $children ) ) {
			$this->errors->add( "{$path}.elements", Definition_Error_Codes::TEMPLATE_NODE_INVALID );
			return [];
		}

		$item_part = null !== $part ? ( $this->repeater_items[ $part ] ?? null ) : null;

		if ( null !== $item_part && $this->is_inside_item ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::REPEATER_NESTED );
			$item_part = null;
		}

		if ( null === $item_part ) {
			return $this->validate_plain_children( $children, $path, $indexes_parts );
		}

		return $this->validate_repeater_children( $children, $path, $item_part, $indexes_parts );
	}

	/**
	 * @return string[]
	 */
	private function in_item_scope( callable $validate ): array {
		$was_inside_item = $this->is_inside_item;
		$this->is_inside_item = true;

		try {
			return $validate();
		} finally {
			$this->is_inside_item = $was_inside_item;
		}
	}

	private function validate_plain_children( array $children, string $path, bool $indexes_parts ): array {
		$parts = [];

		foreach ( $children as $index => $child ) {
			$parts = array_merge( $parts, $this->validate_node( $child, "{$path}.elements.{$index}", $indexes_parts ) );
		}

		return $parts;
	}

	/**
	 * Items repeat the same part names: only the first item is indexed, and every later item
	 * must have the same set of parts and slots as the first one.
	 */
	private function validate_repeater_children( array $children, string $path, string $item_part, bool $indexes_parts ): array {
		$parts = [];
		$first_item_parts = null;

		foreach ( $children as $index => $child ) {
			$child_path = "{$path}.elements.{$index}";

			if ( ! $this->is_repeater_item( $child, $item_part ) ) {
				$parts = array_merge( $parts, $this->validate_node( $child, $child_path, $indexes_parts ) );
				continue;
			}

			if ( null === $first_item_parts ) {
				$first_item_parts = $this->in_item_scope( fn () => $this->validate_node( $child, $child_path, $indexes_parts ) );
				$this->first_item_parts[ $item_part ] ??= $first_item_parts;
				$parts = array_merge( $parts, $first_item_parts );
				continue;
			}

			$item_parts = $this->in_item_scope( fn () => $this->validate_node( $child, $child_path, false ) );

			if ( ! $this->have_same_parts( $first_item_parts, $item_parts ) ) {
				$this->errors->add( $child_path, Definition_Error_Codes::REPEATER_ITEM_SHAPE_MISMATCH );
			}
		}

		return $parts;
	}

	private function is_repeater_item( $child, string $item_part ): bool {
		$child_part = is_array( $child ) ? ( $child[ Widget_Markers::PART_KEY ] ?? null ) : null;

		return $child_part === $item_part;
	}

	public static function get_allowed_types(): array {
		$allowed_types = apply_filters( self::ALLOWED_PART_TYPES_FILTER, self::DEFAULT_ALLOWED_PART_TYPES );

		return is_array( $allowed_types ) ? $allowed_types : self::DEFAULT_ALLOWED_PART_TYPES;
	}

	/**
	 * Widgets (`elType: widget` + `widgetType`) and elements (`elType` only) are looked up in their own manager,
	 * so `{ elType: 'e-heading' }` doesn't resolve to the `e-heading` widget.
	 */
	private function get_props_schema( array $node, string $path ): ?array {
		$is_widget = self::WIDGET_EL_TYPE === ( $node['elType'] ?? null );
		$type_key = $is_widget ? self::WIDGET_TYPE_KEY : self::EL_TYPE_KEY;
		$type_path = "{$path}.{$type_key}";
		$element_type = $node[ $type_key ] ?? null;

		if ( ! $is_widget && array_key_exists( self::WIDGET_TYPE_KEY, $node ) ) {
			$this->errors->add( "{$path}." . self::WIDGET_TYPE_KEY, Definition_Error_Codes::TEMPLATE_NODE_INVALID );
			return null;
		}

		if ( ! is_string( $element_type ) || '' === $element_type ) {
			$this->errors->add( $type_path, Definition_Error_Codes::TEMPLATE_NODE_INVALID );
			return null;
		}

		if ( ! in_array( $element_type, $this->allowed_types, true ) ) {
			$this->errors->add( $type_path, Definition_Error_Codes::PART_TYPE_NOT_ALLOWED );
			return null;
		}

		$element = $is_widget
			? Plugin::$instance->widgets_manager->get_widget_types( $element_type )
			: Plugin::$instance->elements_manager->get_element_types( $element_type );

		if ( ! $element || ! method_exists( $element, 'get_props_schema' ) ) {
			$this->errors->add( $type_path, Definition_Error_Codes::ELEMENT_TYPE_NOT_FOUND );
			return null;
		}

		return $element::get_props_schema();
	}

	private function validate_part_name( array $node, string $path ): ?string {
		if ( ! array_key_exists( Widget_Markers::PART_KEY, $node ) ) {
			$this->require_part_outside_slot( $path );
			return null;
		}

		$part = $node[ Widget_Markers::PART_KEY ];

		if ( ! is_string( $part ) || ! preg_match( Widget_Markers::PART_PATTERN, $part ) ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::PART_INVALID );
			return null;
		}

		return $part;
	}

	/**
	 * Every atom of the closed structure is named, so a part on an element marks it as a widget atom.
	 * Slot content is regular page content and stays unnamed.
	 */
	private function require_part_outside_slot( string $path ): void {
		if ( ! $this->is_inside_slot ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::PART_MISSING );
		}
	}

	/**
	 * The element's props schema is kept so field targets can be checked against it later.
	 */
	private function index_part( string $part, string $path, ?array $schema, bool $is_slot, bool $is_removed ): void {
		if ( isset( $this->parts[ $part ] ) ) {
			$this->errors->add( "{$path}.part", Definition_Error_Codes::PART_DUPLICATE );
			return;
		}

		$this->parts[ $part ] = [
			'path' => $path,
			'schema' => $schema ?? [],
			'is_slot' => $is_slot,
			'is_removed' => $is_removed,
		];
	}

	private function validate_settings( array $node, string $path, array $schema ): void {
		$settings = $node['settings'] ?? [];

		if ( ! is_array( $settings ) ) {
			$this->errors->add( "{$path}.settings", Definition_Error_Codes::TEMPLATE_SETTINGS_INVALID );
			return;
		}

		$result = Props_Parser::make( $schema )->validate( $settings );

		foreach ( $result->errors()->all() as $error ) {
			$this->errors->add( "{$path}.settings.{$error['key']}", Definition_Error_Codes::TEMPLATE_SETTINGS_INVALID );
		}
	}

	/**
	 * Only the keys are checked: the element's own save sanitizes the values. The root takes the widget
	 * title in the editor, so it has no layer name of its own.
	 */
	private function validate_editor_settings( array $node, string $path ): void {
		$editor_settings = $node[ self::EDITOR_SETTINGS_KEY ];
		$editor_path = "{$path}." . self::EDITOR_SETTINGS_KEY;

		if ( ! is_array( $editor_settings ) ) {
			$this->errors->add( $editor_path, Definition_Error_Codes::TEMPLATE_EDITOR_SETTINGS_INVALID );
			return;
		}

		$invalid_keys = array_diff( array_keys( $editor_settings ), self::TEMPLATE_EDITOR_SETTINGS_KEYS );

		if ( self::TEMPLATE_PATH === $path && array_key_exists( self::EDITOR_TITLE_KEY, $editor_settings ) ) {
			$invalid_keys[] = self::EDITOR_TITLE_KEY;
		}

		foreach ( $invalid_keys as $key ) {
			$this->errors->add( "{$editor_path}.{$key}", Definition_Error_Codes::TEMPLATE_EDITOR_SETTINGS_INVALID );
		}
	}

	/**
	 * Code definitions can't reference site global classes, and nodes have no local styles, so any class id is a reference.
	 */
	private function validate_no_global_references( array $node, string $path ): void {
		$classes = $node['settings']['classes']['value'] ?? [];

		if ( is_array( $classes ) && ! empty( $classes ) ) {
			$this->errors->add( "{$path}.settings.classes", Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
		}

		if ( ! is_array( $node['settings'] ?? null ) ) {
			return;
		}

		foreach ( $this->variable_references->find_paths( $node['settings'], "{$path}.settings" ) as $reference_path ) {
			$this->errors->add( $reference_path, Definition_Error_Codes::GLOBAL_REFERENCE_NOT_ALLOWED );
		}
	}

	private function have_same_parts( array $expected, array $actual ): bool {
		sort( $expected );
		sort( $actual );

		return $expected === $actual;
	}
}
