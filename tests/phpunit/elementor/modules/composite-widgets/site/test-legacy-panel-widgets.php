<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Site;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Elements_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Site\Legacy_Panel_Widgets;
use Elementor\Modules\EditorExperience\Module as Editor_Experience_Module;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use Elementor\Utils;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Legacy_Panel_Widgets extends Elementor_Test_Base {
	const SITE_ID = Composite_Widget_Id::SITE_PREFIX . 'promo-card';
	const CODE_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';

	private string $original_atomic_panel_default;

	public function test_build_items__lists_site_widgets_that_are_not_archived() {
		// Arrange.
		$definitions = [
			self::SITE_ID => $this->definition( self::SITE_ID, Widget_Definition::SOURCE_SITE ),
			Composite_Widget_Id::build( 'old', 'site' ) => $this->definition( Composite_Widget_Id::build( 'old', 'site' ), Widget_Definition::SOURCE_SITE, [ Widgets_Definitions_Registry::ARCHIVED_KEY => true ] ),
		];

		// Act.
		$items = Legacy_Panel_Widgets::build_items( $definitions );

		// Assert.
		$this->assertSame( [
			[
				'name' => self::SITE_ID,
				'title' => 'Promo card',
				'icon' => Legacy_Panel_Widgets::ICON,
				'categories' => [ Elements_Manager::CATEGORY_ATOMIC_WIDGETS ],
				'elType' => 'e-flexbox',
				'custom' => [
					'originalWidget' => 'e-flexbox',
					'compositeWidgetId' => self::SITE_ID,
				],
				'disabled' => false,
				'new_until_version' => '',
			],
		], $items );
	}

	public function test_build_items__skips_in_progress_site_widgets() {
		// Arrange.
		$definitions = [
			Composite_Widget_Id::build( 'draft', 'site' ) => $this->definition( Composite_Widget_Id::build( 'draft', 'site' ), Widget_Definition::SOURCE_SITE, [
				Widgets_Definitions_Registry::STAGE_KEY => Widgets_Definitions_Registry::STAGE_IN_PROGRESS,
			] ),
			self::SITE_ID => $this->definition( self::SITE_ID, Widget_Definition::SOURCE_SITE, [
				Widgets_Definitions_Registry::STAGE_KEY => Widgets_Definitions_Registry::STAGE_PUBLISHED,
			] ),
		];

		// Act.
		$items = Legacy_Panel_Widgets::build_items( $definitions );

		// Assert.
		$this->assertSame( [ self::SITE_ID ], array_column( $items, 'name' ) );
	}

	public function test_build_items__lists_built_in_widgets_under_their_category_with_their_icon_and_badge() {
		// Arrange.
		$definitions = [
			self::CODE_ID => $this->definition( self::CODE_ID, Widget_Definition::SOURCE_CODE, [
				'title' => 'Icon button',
				'icon' => 'eicon-icon-button',
				'category' => Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
				'new_until_version' => '4.5',
			] ),
		];

		// Act.
		$items = Legacy_Panel_Widgets::build_items( $definitions, [ self::CODE_ID ] );

		// Assert.
		$this->assertSame( [
			[
				'name' => self::CODE_ID,
				'title' => 'Icon button',
				'icon' => 'eicon-icon-button',
				'categories' => [ Elements_Manager::CATEGORY_ATOMIC_ELEMENTS ],
				'elType' => 'e-flexbox',
				'custom' => [
					'originalWidget' => 'e-flexbox',
					'compositeWidgetId' => self::CODE_ID,
				],
				'disabled' => false,
				'new_until_version' => '4.5',
			],
		], $items );
	}

	public function test_build_items__disables_widgets_that_are_not_insertable() {
		// Arrange.
		$definitions = [
			self::SITE_ID => $this->definition( self::SITE_ID, Widget_Definition::SOURCE_SITE, [ 'insertable' => false ] ),
		];

		// Act.
		$items = Legacy_Panel_Widgets::build_items( $definitions );

		// Assert.
		$this->assertTrue( $items[0]['disabled'] );
	}

	public function test_build_items__adds_the_favorites_category_to_favorite_widgets() {
		// Arrange.
		$definitions = [
			self::SITE_ID => $this->definition( self::SITE_ID, Widget_Definition::SOURCE_SITE ),
			Composite_Widget_Id::build( 'other', 'site' ) => $this->definition( Composite_Widget_Id::build( 'other', 'site' ), Widget_Definition::SOURCE_SITE ),
		];

		// Act.
		$items = Legacy_Panel_Widgets::build_items( $definitions, [ self::SITE_ID ] );

		// Assert.
		$this->assertSame( [ Elements_Manager::CATEGORY_ATOMIC_WIDGETS, Elements_Manager::CATEGORY_FAVORITES ], $items[0]['categories'] );
		$this->assertSame( [ Elements_Manager::CATEGORY_ATOMIC_WIDGETS ], $items[1]['categories'] );
	}

	public function test_get_category__shows_an_upgrade_link_without_pro() {
		if ( Utils::has_pro() ) {
			$this->markTestSkipped( 'Pro is loaded in this run.' );
		}

		// Act.
		$category = Legacy_Panel_Widgets::get_category();

		// Assert.
		$this->assertFalse( $category['hideIfEmpty'] );
		$this->assertSame( Legacy_Panel_Widgets::PROMOTION_URL, $category['promotion']['url'] );
	}

	public function test_register_hooks__places_the_category_right_after_atomic_form() {
		// Arrange.
		$this->original_atomic_panel_default = Plugin::$instance->experiments->get_features( Editor_Experience_Module::EXPERIMENT_NAME )['default'];
		Plugin::$instance->experiments->set_feature_default_state( Editor_Experience_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_INACTIVE );
		( new Legacy_Panel_Widgets() )->register_hooks();
		$elements_manager = $this->elementor()->elements_manager;
		$this->reset_categories( $elements_manager );

		// Act.
		$names = array_keys( $elements_manager->get_categories() );

		// Assert.
		$atomic_form_position = array_search( Elements_Manager::CATEGORY_ATOMIC_FORM, $names, true );

		if ( false === $atomic_form_position ) {
			$this->markTestSkipped( 'The atomic elements experiment is off in this run.' );
		}

		$this->assertSame( Elements_Manager::CATEGORY_ATOMIC_WIDGETS, $names[ $atomic_form_position + 1 ] );
	}

	public function tearDown(): void {
		if ( isset( $this->original_atomic_panel_default ) ) {
			Plugin::$instance->experiments->set_feature_default_state( Editor_Experience_Module::EXPERIMENT_NAME, $this->original_atomic_panel_default );
		}

		$this->reset_categories( $this->elementor()->elements_manager );

		parent::tearDown();
	}

	private function reset_categories( Elements_Manager $elements_manager ): void {
		$categories = new \ReflectionProperty( $elements_manager, 'categories' );
		$categories->setAccessible( true );
		$categories->setValue( $elements_manager, null );
	}

	private function definition( string $id, string $source, array $overrides = [] ): array {
		return array_merge( [
			'id' => $id,
			'version' => 1,
			'source' => $source,
			'title' => 'Promo card',
			'template' => [
				'elType' => 'e-flexbox',
				'part' => 'root',
			],
			'insertable' => true,
		], $overrides );
	}
}
