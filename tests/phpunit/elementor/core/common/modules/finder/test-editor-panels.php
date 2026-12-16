<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Common\Modules\Finder;

use Elementor\Core\Common\Modules\Finder\Categories\Editor_Panels;
use Elementor\Modules\EditorExperience\Module as EditorExperienceModule;
use Elementor\Modules\SiteNavigation\Module as SiteNavigationModule;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Editor_Panels extends Elementor_Test_Base {

	private array $original_states = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_states = array_column( Plugin::$instance->experiments->get_features(), 'state', 'name' );

		$this->act_as_admin();
	}

	public function tearDown(): void {
		Plugin::$instance->editor->set_edit_mode( null );

		foreach ( $this->original_states as $name => $state ) {
			if ( Plugin::$instance->experiments->get_features( $name )['state'] !== $state ) {
				Plugin::$instance->experiments->set_feature_state( $name, $state );
			}
		}

		parent::tearDown();
	}

	public function test_get_category_items__returns_empty_outside_edit_mode() {
		// Arrange
		Plugin::$instance->editor->set_edit_mode( false );
		$this->set_experiment_state( SiteNavigationModule::PAGES_PANEL_EXPERIMENT_NAME, true );

		// Act
		$items = ( new Editor_Panels() )->get_category_items();

		// Assert
		$this->assertSame( [], $items );
	}

	public function test_get_category_items__omits_site_content_when_pages_panel_is_inactive() {
		// Arrange
		Plugin::$instance->editor->set_edit_mode( true );
		$this->set_experiment_state( SiteNavigationModule::PAGES_PANEL_EXPERIMENT_NAME, false );

		// Act
		$items = ( new Editor_Panels() )->get_category_items();

		// Assert
		$this->assertArrayNotHasKey( 'site-content', $items );
	}

	public function test_get_category_items__includes_site_content_when_pages_panel_is_active() {
		// Arrange
		Plugin::$instance->editor->set_edit_mode( true );
		$this->set_experiment_state( SiteNavigationModule::PAGES_PANEL_EXPERIMENT_NAME, true );

		// Act
		$items = ( new Editor_Panels() )->get_category_items();

		// Assert
		$this->assertSame( 'site-content', $items['site-content']['event']['detail']['panel'] );
	}

	public function test_get_category_items__omits_editor_experience_items_when_inactive() {
		// Arrange
		Plugin::$instance->editor->set_edit_mode( true );
		$this->set_experiment_state( EditorExperienceModule::EXPERIMENT_NAME, false );

		// Act
		$items = ( new Editor_Panels() )->get_category_items();

		// Assert
		$this->assertArrayNotHasKey( 'atomic-panel', $items );
		$this->assertArrayNotHasKey( 'design-system', $items );
	}

	private function set_experiment_state( string $name, bool $is_active ) {
		Plugin::$instance->experiments->set_feature_state(
			$name,
			$is_active ? 'active' : 'inactive'
		);
	}
}
