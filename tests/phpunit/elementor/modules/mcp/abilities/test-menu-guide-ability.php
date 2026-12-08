<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp\Abilities;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\Mcp\Abilities\Menu_Guide_Ability;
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


	private function enum_of( string $key ): array {
		return Atomic_Menu::get_props_schema()[ $key ]->get_prop_type( String_Prop_Type::get_key() )->get_enum();
	}
	private function guide(): string {
		return ( new Menu_Guide_Ability() )->execute();
	}
}
