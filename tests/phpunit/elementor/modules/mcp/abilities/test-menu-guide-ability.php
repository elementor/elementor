<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp\Abilities;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\Mcp\Abilities\Menu_Guide_Ability;
use Elementor\Modules\Mcp\Abilities\Menu_Guide_Section_Ability;
use Elementor\Modules\Mcp\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Menu_Guide_Ability extends Elementor_Test_Base {

	public function test_execute__returns_the_guide_markdown() {
		// Act
		$guide = $this->guide();

		// Assert
		$this->assertStringStartsWith( '# MENU GUIDE (e-menu)', $guide );
	}

	public function test_skeleton__json_block_parses_and_names_the_menu_parts() {
		// Arrange
		preg_match( '/```json\n(.+?)\n```/s', $this->guide(), $matches );

		// Act
		$skeleton = json_decode( $matches[1] ?? '', true );

		// Assert
		$this->assertSame( JSON_ERROR_NONE, json_last_error() );
		$this->assertSame( 'Main', $skeleton['menu']['menu-name'] );
		$this->assertTrue( $skeleton['entry-services']['submenu'] );
		$this->assertArrayHasKey( 'label-open', $skeleton['toggle'] );
	}

	public function test_settings__enums_match_the_menu_schema() {
		// Arrange
		$guide = $this->guide();
		preg_match( '/^## Settings\n(.+?)\n## /ms', $guide, $matches );
		$settings = $matches[1] ?? '';

		// Assert
		$this->assertSame( [ 'overlay', 'in-flow' ], $this->enum_of( 'collapsed-position' ) );
		$this->assertSame( [ 'one-per-level', 'multiple' ], $this->enum_of( 'collapsed-submenus' ) );
		$this->assertSame( [ 'click', 'hover' ], $this->enum_of( 'open-submenus-on' ) );

		foreach ( [ 'collapsed-position', 'collapsed-submenus', 'open-submenus-on', 'collapse-breakpoint' ] as $key ) {
			foreach ( $this->enum_of( $key ) as $value ) {
				$this->assertStringContainsString( '`' . $value . '`', $settings, "$key: $value" );
			}
		}
	}


	public function test_core_guide__names_every_error_code_and_setting_that_has_a_section() {
		// Arrange
		$guide = $this->guide();

		// Act
		$sections = Menu_Guide_Section_Ability::SECTIONS;

		// Assert
		foreach ( $sections as $section ) {
			$name = basename( $section );

			$this->assertStringContainsString( '`' . $name . '`', $guide, $section );
		}
	}

	public function test_sections__each_is_served_by_its_resource_uri_with_its_own_content() {
		// Arrange
		$registry = Module::build_core_registry();

		foreach ( Menu_Guide_Section_Ability::SECTIONS as $section ) {
			// Act
			$ability = $registry->find_resource_by_uri( Menu_Guide_Section_Ability::uri_for( $section ) );
			$content = $ability ? $ability->execute() : '';

			// Assert
			$this->assertNotNull( $ability, $section );
			$this->assertStringStartsWith( '# ' . basename( $section ), $content, $section );
		}
	}

	public function test_sections__every_ability_id_is_a_valid_wordpress_ability_name() {
		foreach ( Menu_Guide_Section_Ability::SECTIONS as $section ) {
			// Arrange
			$method = new \ReflectionMethod( Menu_Guide_Section_Ability::class, 'get_ability_id' );
			$method->setAccessible( true );

			// Act
			$id = $method->invoke( new Menu_Guide_Section_Ability( $section ) );

			// Assert
			$this->assertMatchesRegularExpression( '/^[a-z0-9-]+\/[a-z0-9-]+$/', $id, $section );
		}
	}

	public function test_element_removed_section__resends_only_when_the_menu_was_left_out() {
		// Arrange
		$section = $this->section( 'errors/menu_structure_element_removed' );

		// Assert
		$this->assertStringContainsString( 'so the Menu was left out', $section );
		$this->assertStringContainsString( 'Do not resend', $section );
	}

	public function test_item_empty_section__asks_for_the_label_before_saving_and_never_resends_a_saved_menu() {
		// Arrange
		$section = $this->section( 'errors/menu_item_empty' );

		// Assert
		$this->assertStringContainsString( 'Put the label inside it', $section );
		$this->assertStringContainsString( 'dry run', $section );
		$this->assertStringContainsString( 'do not resend', $section );
	}

	public function test_core_guide__stays_free_of_error_tables_and_settings_detail() {
		// Arrange
		$guide = $this->guide();

		// Assert
		$this->assertStringNotContainsString( '| Code |', $guide );
		$this->assertStringNotContainsString( 'Submenus (Elementor Pro)', $guide );
	}

	private function enum_of( string $key ): array {
		return Atomic_Menu::get_props_schema()[ $key ]->get_prop_type( String_Prop_Type::get_key() )->get_enum();
	}

	private function guide(): string {
		return ( new Menu_Guide_Ability() )->execute();
	}

	private function section( string $section ): string {
		return ( new Menu_Guide_Section_Ability( $section ) )->execute();
	}
}
