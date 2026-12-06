<?php

namespace Elementor\Testing\Modules\Mcp\Abilities\Build_Composition;

use Elementor\Modules\Mcp\Abilities\Utils\Composition_Compiler;
use Elementor\Modules\Mcp\Abilities\Utils\Menu_Composition_Content;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Composition_Compiler_Menu extends Elementor_Test_Base {
	const BARE_MENU_XML = '<e-menu configuration-id="menu"><e-menu-items configuration-id="items"><e-menu-entry configuration-id="entry"><e-menu-item configuration-id="item"/></e-menu-entry></e-menu-items><e-menu-toggle configuration-id="toggle"><e-menu-toggle-closed configuration-id="closed"/><e-menu-toggle-open configuration-id="open"/></e-menu-toggle></e-menu>';

	const FULL_MENU_XML = '<e-menu configuration-id="menu"><e-menu-items configuration-id="items"><e-menu-entry configuration-id="entry"><e-menu-item configuration-id="item"><e-paragraph configuration-id="label"/></e-menu-item></e-menu-entry></e-menu-items><e-menu-toggle configuration-id="toggle"><e-menu-toggle-closed configuration-id="closed"><e-svg configuration-id="closed-icon"/></e-menu-toggle-closed><e-menu-toggle-open configuration-id="open"><e-svg configuration-id="open-icon"/></e-menu-toggle-open></e-menu-toggle></e-menu>';

	public function test_compile__bare_menu_seeds_toggle_icons_and_warns() {
		// Act.
		$compiled = $this->compile( [ 'xml_structure' => self::BARE_MENU_XML ] );

		// Assert.
		$codes = $this->warning_codes( $compiled );
		$this->assertContains( Menu_Composition_Content::CODE_ITEM_EMPTY, $codes );
		$this->assertSame( 2, count( array_keys( $codes, Menu_Composition_Content::CODE_TOGGLE_STATE_EMPTY, true ) ) );

		$toggle = $this->find_by_type( $compiled['elements'], 'e-menu-toggle' );
		foreach ( $toggle['elements'] as $state ) {
			$this->assertSame( 'e-svg', $state['elements'][0]['widgetType'] ?? $state['elements'][0]['elType'] );
		}
	}

	public function test_compile__full_menu_keeps_labels_and_styles_without_menu_warnings() {
		// Arrange.
		$input = [
			'xml_structure' => self::FULL_MENU_XML,
			'element_config' => [
				'label' => [ 'paragraph' => 'Home' ],
				'closed-icon' => [ 'svg' => [ 'value' => 'fa-solid fa-bars', 'library' => 'fa-solid' ] ],
			],
			'style' => [
				'label' => 'color: #ff0000; &:hover { color: #0000ff; }',
			],
		];

		// Act.
		$compiled = $this->compile( $input );

		// Assert.
		$codes = $this->warning_codes( $compiled );
		$this->assertNotContains( Menu_Composition_Content::CODE_ITEM_EMPTY, $codes );
		$this->assertNotContains( Menu_Composition_Content::CODE_TOGGLE_STATE_EMPTY, $codes );

		$label = $this->find_by_type( $compiled['elements'], 'e-paragraph' );
		$this->assertStringContainsString( 'Home', wp_json_encode( $label['settings']['paragraph'] ) );
		$this->assertNotEmpty( $label['styles'] );
	}

	public function test_compile__collapsed_recipe_keeps_a_column_variant_on_menu_items() {
		// Arrange.
		$input = [
			'xml_structure' => self::FULL_MENU_XML,
			'element_config' => [ 'menu' => [ 'collapse-breakpoint' => 'mobile' ] ],
			'style' => [
				'menu' => '@media(--mobile) { flex-grow: 1; justify-content: flex-end; }',
				'items' => 'display: flex; flex-direction: row; gap: 2rem; @media(--mobile) { flex-direction: column; padding: 1rem; background: #ffffff; border-radius: 12px; box-shadow: 0 16px 32px rgba(23, 23, 20, 0.12); }',
			],
		];

		// Act.
		$compiled = $this->compile( $input );

		// Assert.
		$items = $this->find_by_type( $compiled['elements'], 'e-menu-items' );
		$variants = array_merge( ...array_column( $items['styles'], 'variants' ) );
		$mobile_variants = array_filter( $variants, fn( array $variant ) => 'mobile' === ( $variant['meta']['breakpoint'] ?? null ) );
		$this->assertNotEmpty( $mobile_variants );
		$this->assertStringContainsString( 'column', wp_json_encode( $mobile_variants ) );
		$this->assertStringContainsString( 'box-shadow', wp_json_encode( $mobile_variants ) );

		$menu = $this->find_by_type( $compiled['elements'], 'e-menu' );
		$this->assertStringContainsString( 'flexGrow', wp_json_encode( $menu['styles'] ) );
	}

	public function test_compile__menu_labels_default_to_inline_span_like_the_editor_menu() {
		// Act.
		$compiled = $this->compile( [
			'xml_structure' => self::FULL_MENU_XML,
			'element_config' => [ 'label' => [ 'paragraph' => 'Home' ] ],
		] );

		// Assert.
		$label = $this->find_by_type( $compiled['elements'], 'e-paragraph' );
		$this->assertSame( 'span', $label['settings']['tag']['value'] );
	}

	public function test_compile__menu_label_keeps_an_explicit_tag() {
		// Act.
		$compiled = $this->compile( [
			'xml_structure' => self::FULL_MENU_XML,
			'element_config' => [ 'label' => [ 'paragraph' => 'Home', 'tag' => 'p' ] ],
		] );

		// Assert.
		$label = $this->find_by_type( $compiled['elements'], 'e-paragraph' );
		$this->assertSame( 'p', $label['settings']['tag']['value'] );
	}

	public function test_compile__warns_on_keys_matching_no_configuration_id() {
		// Act.
		$compiled = $this->compile( [
			'xml_structure' => self::FULL_MENU_XML,
			'style' => [ 'missing' => 'color: red;' ],
		] );

		// Assert.
		$this->assertContains( 'configuration_id_not_found', $this->warning_codes( $compiled ) );
	}

	private function compile( array $input ) {
		$compiled = Composition_Compiler::make()->compile( $input, null, [], Composition_Compiler::COMPONENT_PARENT_ID );
		$this->assertIsArray( $compiled );

		return $compiled;
	}

	private function warning_codes( array $compiled ): array {
		return array_column( $compiled['warnings']->all(), 'code' );
	}

	private function find_by_type( array $nodes, string $type ): ?array {
		foreach ( $nodes as $node ) {
			if ( $type === ( $node['widgetType'] ?? $node['elType'] ) ) {
				return $node;
			}

			$found = $this->find_by_type( $node['elements'] ?? [], $type );
			if ( $found ) {
				return $found;
			}
		}

		return null;
	}
}
