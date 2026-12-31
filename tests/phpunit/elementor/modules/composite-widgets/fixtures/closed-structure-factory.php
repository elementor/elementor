<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/composite-widget-id.php';

class Closed_Structure_Factory {
	const WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'closed-widget';
	const LIST_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'closed-list';
	const TABS_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'closed-tabs';
	const TABS_MAX_ITEMS = 3;
	const LIST_MIN_ITEMS = 1;
	const LIST_MAX_ITEMS = 3;

	public static function make(): Closed_Structure {
		return new Closed_Structure( self::make_registry() );
	}

	public static function make_registry(): Widgets_Definitions_Registry {
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make() )
		);

		foreach ( [ self::definition(), self::list_definition(), self::tabs_definition() ] as $definition ) {
			if ( ! $registry->register( $definition ) ) {
				throw new \RuntimeException( "The closed-structure test definition {$definition['id']} did not register." );
			}
		}

		return $registry;
	}

	/**
	 * Two tabs and their two panels, in repeaters where `panels` follows `tabs`.
	 */
	public static function tabs_definition(): array {
		$tab = [ 'elType' => 'e-flexbox', 'part' => 'tab' ];
		$panel = [ 'elType' => 'e-flexbox', 'part' => 'panel' ];

		return [
			'id' => self::TABS_WIDGET_ID,
			'version' => 1,
			'title' => 'Closed tabs',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[ 'elType' => 'e-flexbox', 'part' => 'tab_list', 'elements' => [ $tab, $tab ] ],
					[ 'elType' => 'e-flexbox', 'part' => 'panel_area', 'elements' => [ $panel, $panel ] ],
				],
			],
			'general' => [
				[ 'repeater' => 'tabs', 'label' => 'Tabs', 'item' => 'tab', 'container' => 'tab_list', 'item_fields' => [], 'min' => 1, 'max' => self::TABS_MAX_ITEMS ],
				[ 'repeater' => 'panels', 'label' => 'Panels', 'item' => 'panel', 'container' => 'panel_area', 'item_fields' => [], 'follows' => 'tabs' ],
			],
		];
	}

	private static function definition(): array {
		return [
			'id' => self::WIDGET_ID,
			'version' => 1,
			'title' => 'Closed widget',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'title',
					],
				],
			],
			'general' => [],
		];
	}

	/**
	 * A list of one to three items, each an `item` flexbox with an `item_title` heading.
	 */
	private static function list_definition(): array {
		$item = [
			'elType' => 'e-flexbox',
			'part' => 'item',
			'elements' => [
				[
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'part' => 'item_title',
				],
			],
		];

		return [
			'id' => self::LIST_WIDGET_ID,
			'version' => 1,
			'title' => 'Closed list',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[
						'elType' => 'e-flexbox',
						'part' => 'items',
						'elements' => [ $item, $item ],
					],
				],
			],
			'general' => [
				[
					'repeater' => 'items',
					'label' => 'Items',
					'item' => 'item',
					'container' => 'items',
					'item_fields' => [],
					'min' => self::LIST_MIN_ITEMS,
					'max' => self::LIST_MAX_ITEMS,
				],
			],
		];
	}
}
