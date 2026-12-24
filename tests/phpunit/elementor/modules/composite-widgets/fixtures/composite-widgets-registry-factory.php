<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

class Composite_Widgets_Registry_Factory {
	const CODE_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'card';
	const REPEATER_WIDGET_ID = Composite_Widget_Id::TEST_PREFIX . 'list';
	const SITE_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'promo';
	const ARCHIVED_SITE_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'old-promo';
	const SUPERSEDED_SITE_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'first-promo';
	const WIDGET_VERSION = 1;
	const ROOT_PADDING_PX = 12;
	const PRESET_ID = 'tone';
	const DEFAULT_OPTION_ID = 'light';
	const OTHER_OPTION_ID = 'dark';
	const LIGHT_TITLE_COLOR = '#111111';
	const DARK_COLOR = '#ffffff';

	public static function make(): Widgets_Definitions_Registry {
		return self::build( function ( Site_Definitions_Registrar $registrar ) {
			$registrar->register( self::definition( self::SITE_WIDGET_ID ) );
			$registrar->register( self::definition( self::ARCHIVED_SITE_WIDGET_ID ), true );
			$registrar->register( self::definition( self::SUPERSEDED_SITE_WIDGET_ID ), false, false, self::SITE_WIDGET_ID );
		} );
	}

	/**
	 * The registry as Core builds it without a site provider (Elementor Pro missing or deactivated).
	 */
	public static function make_without_site_widgets(): Widgets_Definitions_Registry {
		return self::build( null );
	}

	private static function build( ?callable $register_site_definitions ): Widgets_Definitions_Registry {
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			$register_site_definitions
		);

		$registry->register( self::definition( self::CODE_WIDGET_ID ) );
		$registry->register( self::repeater_definition() );

		$expected_ids = $register_site_definitions
			? [ self::CODE_WIDGET_ID, self::REPEATER_WIDGET_ID, self::SITE_WIDGET_ID, self::ARCHIVED_SITE_WIDGET_ID, self::SUPERSEDED_SITE_WIDGET_ID ]
			: [ self::CODE_WIDGET_ID, self::REPEATER_WIDGET_ID ];

		foreach ( $expected_ids as $id ) {
			if ( ! $registry->get( $id ) ) {
				throw new \RuntimeException( "The test composite widget \"{$id}\" did not register." );
			}
		}

		return $registry;
	}

	/**
	 * A list whose two repeater items share the `item` and `item_title` part names.
	 */
	public static function repeater_definition(): array {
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
			'id' => self::REPEATER_WIDGET_ID,
			'version' => self::WIDGET_VERSION,
			'title' => 'List',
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
					'item_fields' => [
						[
							'label' => 'Title',
							'target' => [
								'part' => 'item_title',
								'prop' => 'title',
							],
						],
					],
				],
			],
		];
	}

	/**
	 * A root with a default style, a heading part, an open slot, and a preset whose default option styles the title
	 * and whose other option styles the root and the title.
	 */
	public static function definition( string $id ): array {
		return [
			'id' => $id,
			'version' => self::WIDGET_VERSION,
			'title' => 'Card',
			'style' => [
				'defaults' => [
					'root' => self::style( [
						'padding' => [
							'$$type' => 'size',
							'value' => [
								'size' => self::ROOT_PADDING_PX,
								'unit' => 'px',
							],
						],
					] ),
				],
				'sections' => [
					[
						'section' => 'Style',
						'fields' => [
							[
								'id' => self::PRESET_ID,
								'label' => 'Tone',
								'default' => self::DEFAULT_OPTION_ID,
								'options' => [
									[
										'id' => self::DEFAULT_OPTION_ID,
										'label' => 'Light',
										'styles' => [
											'title' => self::color_style( self::LIGHT_TITLE_COLOR ),
										],
									],
									[
										'id' => self::OTHER_OPTION_ID,
										'label' => 'Dark',
										'styles' => [
											'root' => self::color_style( self::DARK_COLOR ),
											'title' => self::color_style( self::DARK_COLOR ),
										],
									],
								],
							],
						],
					],
				],
			],
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
				'elements' => [
					[
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'part' => 'title',
					],
					[
						'elType' => 'e-flexbox',
						'part' => 'content',
						'slot' => true,
						'elements' => [],
					],
				],
			],
			'general' => [
				[
					'section' => 'Content',
					'fields' => [
						[
							'label' => 'Title',
							'target' => [
								'part' => 'title',
								'prop' => 'title',
							],
						],
					],
				],
			],
		];
	}

	private static function color_style( string $color ): array {
		return self::style( [
			'color' => [
				'$$type' => 'color',
				'value' => $color,
			],
		] );
	}

	private static function style( array $props ): array {
		return [
			'variants' => [
				[
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'props' => $props,
				],
			],
		];
	}
}
