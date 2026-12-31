<?php

namespace Elementor\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\Mcp\Abilities\Abstract_Ability;
use Elementor\Modules\Mcp\Abilities\Ability_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Composite_Widgets_Resource_Ability extends Abstract_Ability {
	const URI = 'elementor://composite-widgets';

	private ?Widgets_Definitions_Registry $registry;

	public function __construct( ?Widgets_Definitions_Registry $registry = null ) {
		$this->registry = $registry;
	}

	protected function get_ability_id(): string {
		return 'elementor/composite-widgets-resource';
	}

	protected function get_definition(): Ability_Definition {
		$description = __( 'Composite widgets: ready-made structures placed with <e-widget> in elementor/build-composition. Read it before placing one: it lists each widget\'s parts, main fields and whether it can be inserted now, and how to configure them.', 'elementor' );

		return new Ability_Definition(
			__( 'Composite Widgets', 'elementor' ),
			$description,
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type' => 'resource',
					'uri' => self::URI,
					'public' => true,
					'mimeType' => 'application/json',
					'description' => $description,
				],
			],
			fn () => current_user_can( 'edit_posts' )
		);
	}

	public function execute( $input = [] ) {
		$registry = $this->registry ?? Module::get_active_registry();

		return wp_json_encode( [
			'usage' => $this->get_usage(),
			'widgets' => $registry ? $this->build_widgets( $registry ) : [],
			'allowed_part_types' => Template_Rules::get_allowed_types(),
		] );
	}

	/**
	 * Archived widgets stay registered for the copies already on pages, but new copies can't be added, so agents don't
	 * see them here.
	 */
	private function build_widgets( Widgets_Definitions_Registry $registry ): array {
		$definitions = array_filter(
			$registry->all(),
			fn ( array $definition ) => empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] )
		);

		return array_values( array_map( [ Widget_Schema_Builder::class, 'build' ], $definitions ) );
	}

	/**
	 * @return string[]
	 */
	private function get_usage(): array {
		return [
			__( 'Before building a block from atoms, check each widget\'s description here and prefer an insertable widget whose description matches the request, placing it with <e-widget>.', 'elementor' ),
			__( 'Place a widget in elementor/build-composition as the self-closing leaf tag <e-widget configuration-id="buy-button"/>, with element_config { "buy-button": { "widget_id": "<widget id>" } } only. <e-widget> takes no children.', 'elementor' ),
			__( 'Configure a part under the key "<configuration-id>.<part>" (e.g. "buy-button.label") in element_config, style, classes and interactions, with that part element\'s own schema. The widget\'s configuration-id alone styles its root. A key that matches no part is skipped with a widget_part_not_found warning; never use a part key as another element\'s configuration-id.', 'elementor' ),
			__( 'A widget\'s "fields" (and a repeater\'s "item_fields" and "list_fields") are its main content controls: "target" names the part and its prop. For the prop\'s schema, call elementor/get-widget-schemas with the part\'s "type" from "parts" and read the prop there.', 'elementor' ),
			__( 'A widget\'s "repeaters" are lists of items of one shape inside the "container" part, each item rooted at the "item" part. Set how many items a list starts with in element_config { "x": { "widget_id": "<widget id>", "items": { "<repeater id>": 3 } } }, between the repeater\'s "min" and "max" (template items first, then copies of the item). Configure each item\'s parts under "x.<repeater id>.<n>.<part>", n counting the items from 0 (e.g. "x.features.2.feature_text"). Parts marked "repeated": true exist once per item, so "x.<part>" skips them with a widget_part_repeated warning. A repeater with "follows" is a second list paired by position with the repeater it names (e.g. panels that follow tabs): set the count on the followed repeater only, at insertion and in elementor/manage-elements, and both lists get it. elementor/manage-elements also duplicates, moves and deletes the paired items together (linked_items in its result).', 'elementor' ),
			__( 'A widget\'s "presets" are its appearance choices: each one gives the copy one of its "options", and a copy starts on the preset\'s "default". Pick options at insertion in element_config { "x": { "widget_id": "<widget id>", "presets": { "<preset id>": "<option id>" } } }; leave a preset out to keep its default. Change them later on the widget root with elementor/manage-elements action=update and widget: { "presets": { "<preset id>": "<option id>" } } (unspecified keys stay, null resets to the preset\'s default). An unknown preset is skipped (widget_preset_not_found warning), and an unknown option keeps the current choice (widget_preset_option_not_found warning). elementor/get-page-structure shows the choice in the root\'s "widget.values.presets" and, with include_content, each part\'s resulting styles in "widget_styles". A part\'s own style (x.<part> in style) wins over its preset at the same breakpoint and state.', 'elementor' ),
			__( 'A widget\'s "settings" configure its behavior (a duration, a text to copy), not its content or design. Set them at insertion in element_config { "x": { "widget_id": "<widget id>", "settings": { "<setting key>": <plain value matching its schema> } } }; leave a setting out to keep its default. Change them later on the widget root with elementor/manage-elements action=update and widget: { "settings": { "<setting key>": <plain value> } } (unspecified keys stay, null resets to the setting\'s default). An unknown key is skipped (widget_setting_not_found warning), and a value that doesn\'t match the schema is skipped (widget_setting_invalid warning). elementor/get-page-structure shows the stored values in the root\'s "widget.settings", in the same plain shape.', 'elementor' ),
			__( 'resolved_xml has the widget root\'s element id only; read its parts\' element ids with elementor/get-page-structure, where repeater item roots carry "repeater": "<repeater id>". The structure is closed: settings and styles of its parts can be updated with elementor/manage-elements, but parts can\'t be added, moved, duplicated or deleted, except repeater items: elementor/manage-elements can duplicate or delete an item root (within the repeater\'s min and max) and move it inside its own list (new_parent_id = the container part\'s element id), and action=update on the widget root with widget: { "items": { "<repeater id>": <total count> } } adds items after the last one, also to an empty list (their ids are in the result\'s widget.added_items). A count lower than the current one is an error: remove items with action=delete. Only a part with "slot": true takes new children (pass its element id as parent_id).', 'elementor' ),
			__( 'A widget\'s parts can come with default interactions; elementor/get-page-structure with include_content shows them on each part. Interactions set under "x.<part>" in elementor/build-composition, or on the part\'s element id in elementor/manage-elements, replace that part\'s whole list, so include the defaults you want to keep. Item shape and rules: elementor://interactions/schema.', 'elementor' ),
			__( 'Only insert widgets with "insertable": true. Widget ids starting with "elementor/site/" are saved site widgets and need an active Elementor Pro license; without it they are skipped and reported in pro_features_discovery, and the rest of the composition is built.', 'elementor' ),
			__( 'Archived saved widgets are not listed here: they can\'t be inserted, but their copies on pages still work and can be edited. To read the parts and presets of such a copy\'s widget, call elementor/list-widgets with its widget_id.', 'elementor' ),
			__( 'A saved widget with "stage": "in_progress" is still being built: it has no panel tile, any change to it is allowed, and its copies are meant for drafts. It becomes "published" when a published page holding a copy is saved or published, or with elementor/manage-widget action "publish". Publishing can\'t be undone.', 'elementor' ),
		];
	}
}
