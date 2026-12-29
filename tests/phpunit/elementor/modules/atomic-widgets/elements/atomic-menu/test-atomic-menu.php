<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Elements\AtomicMenu;

use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Entry\Atomic_Menu_Entry;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Item\Atomic_Menu_Item;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Items\Atomic_Menu_Items;
use Elementor\Modules\AtomicWidgets\Elements\TemplateRenderer\Template_Renderer;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\AtomicWidgets\Styles\Styles_Renderer;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Context_Helper;
use Elementor\Plugin;
use Elementor\Utils;
use ElementorEditorTesting\Elementor_Test_Base;
use ElementorEditorTesting\Traits\Breakpoints_Trait;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Atomic_Menu extends Elementor_Test_Base {
	use Breakpoints_Trait;


	const LOCKED_TYPES = [
		'e-menu-items',
		'e-menu-entry',
		'e-menu-item',
		'e-menu-toggle',
		'e-menu-toggle-closed',
		'e-menu-toggle-open',
	];

	private $original_element_types;

	public function set_up() {
		parent::set_up();

		$this->original_element_types = $this->get_element_types_property()->getValue( Plugin::$instance->elements_manager );
	}

	public function tear_down() {
		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, $this->original_element_types );
		Plugin::$instance->experiments->set_feature_default_state( Atomic_Widgets_Module::EXPERIMENT_NAV_MENU, Experiments_Manager::STATE_INACTIVE );
		remove_all_filters( 'elementor/atomic-widgets/menu/submenu/is_locked' );

		parent::tear_down();
	}

	private function get_element_types_property(): \ReflectionProperty {
		$property = new \ReflectionProperty( Plugin::$instance->elements_manager, '_element_types' );
		$property->setAccessible( true );

		return $property;
	}

	private function register_elements_with_experiment( string $state ) {
		Plugin::$instance->experiments->set_feature_default_state( Atomic_Widgets_Module::EXPERIMENT_NAV_MENU, $state );

		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, null );

		Plugin::$instance->elements_manager->get_element_types();
	}

	private function get_config( string $type ): array {
		return Plugin::$instance->elements_manager->get_element_types( $type )->get_config();
	}

	private function expand( array $node, int &$seq ): array {
		$node['id'] = 'menuunit' . ( ++$seq );

		$children = [];
		foreach ( $node['elements'] ?? [] as $child ) {
			$children[] = $this->expand( $child, $seq );
		}
		$node['elements'] = $children;

		return $node;
	}

	private function render_menu( array $settings = [], ?array $first_item_link = null, bool $empty_first_item = false ): string {
		$seq = 0;
		$children = $this->get_config( 'e-menu' )['default_children'];

		if ( $empty_first_item ) {
			$children[0]['elements'][0]['elements'] = [];
		}


		if ( null !== $first_item_link ) {
			$children[0]['elements'][0]['elements'][0]['settings']['link'] = $first_item_link;
		}

		$tree = $this->expand( [
			'elType' => 'e-menu',
			'settings' => $settings,
			'elements' => $children,
		], $seq );

		$instance = Plugin::$instance->elements_manager->create_element_instance( $tree );
		$this->assertNotNull( $instance );

		ob_start();
		$instance->print_element();

		return ob_get_clean();
	}

	public function test_no_type_is_registered_when_experiment_is_inactive() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_INACTIVE );

		foreach ( array_merge( [ 'e-menu' ], self::LOCKED_TYPES ) as $type ) {
			$this->assertNull( Plugin::$instance->elements_manager->get_element_types( $type ), $type );
		}
	}

	public function test_all_types_are_registered_when_experiment_is_active() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		foreach ( array_merge( [ 'e-menu' ], self::LOCKED_TYPES ) as $type ) {
			$this->assertNotNull( Plugin::$instance->elements_manager->get_element_types( $type ), $type );
		}
	}

	public function test_only_menu_is_shown_in_panel_and_locked_types_are_permanently_locked() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$this->assertTrue( $this->get_config( 'e-menu' )['show_in_panel'] );
		$this->assertArrayNotHasKey( 'permanently_locked', $this->get_config( 'e-menu' )['meta'] );

		foreach ( self::LOCKED_TYPES as $type ) {
			$config = $this->get_config( $type );

			$this->assertFalse( $config['show_in_panel'], $type );
			$this->assertTrue( $config['meta']['permanently_locked'], $type );
		}
	}

	public function test_allowed_child_types() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$this->assertSame( [ 'e-menu-items', 'e-menu-toggle' ], $this->get_config( 'e-menu' )['allowed_child_types'] );
		$this->assertSame( [ 'e-menu-toggle-closed', 'e-menu-toggle-open' ], $this->get_config( 'e-menu-toggle' )['allowed_child_types'] );
		$this->assertSame( [], $this->get_config( 'e-menu-toggle-closed' )['allowed_child_types'] );
		$this->assertSame( [], $this->get_config( 'e-menu-toggle-open' )['allowed_child_types'] );
		$this->assertSame( [ 'e-menu-entry' ], $this->get_config( 'e-menu-items' )['allowed_child_types'] );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], $this->get_config( 'e-menu-entry' )['allowed_child_types'] );
		$this->assertSame( [], $this->get_config( 'e-menu-item' )['allowed_child_types'] );
	}

	public function test_entry_submenu_defaults_to_off() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$prop = Atomic_Menu_Entry::get_props_schema()[ Atomic_Menu_Entry::SUBMENU_PROP ];

		// Assert.
		$this->assertSame( 'submenu', Atomic_Menu_Entry::SUBMENU_PROP );
		$this->assertSame( [
			'$$type' => 'boolean',
			'value' => false,
		], $prop->get_default() );
	}

	public function test_get_config__entry_declares_submenu_children_dependencies() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$dependencies = $this->get_config( 'e-menu-entry' )['children_dependencies'];

		// Assert.
		$this->assertSame( [ 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $dependencies, 'child_type' ) );
		$this->assertSame(
			[
				[
					'kind' => 'after_type',
					'value' => 'e-menu-item',
				],
				[
					'kind' => 'after_type',
					'value' => 'e-menu-submenu-trigger',
				],
			],
			array_column( $dependencies, 'position' )
		);

		foreach ( $dependencies as $dependency ) {
			$this->assertTrue( $dependency['stash'] );
			$this->assertSame( 'eq', $dependency['when']['terms'][0]['operator'] );
			$this->assertSame( [ 'submenu' ], $dependency['when']['terms'][0]['path'] );
			$this->assertTrue( $dependency['when']['terms'][0]['value'] );
			$this->assertSame( $dependency['child_type'], $dependency['default_model']['elType'] );
			$this->assertTrue( $dependency['default_model']['isLocked'] );
			$this->assertTrue( $dependency['default_model']['hydrateDefaultChildren'] );
		}
	}

	public function test_default_content__no_entry_enables_submenu_when_locked() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$entries = $this->get_config( 'e-menu' )['default_children'][0]['elements'];

		// Assert.
		foreach ( $entries as $entry ) {
			$this->assertArrayNotHasKey( Atomic_Menu_Entry::SUBMENU_PROP, $entry['settings'] ?? [] );
		}
	}

	public function test_default_content__services_entry_enables_submenu_when_unlocked() {
		// Arrange.
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$entries = $this->get_config( 'e-menu' )['default_children'][0]['elements'];

		// Assert.
		$enabled = array_map(
			fn( $entry ) => $entry['settings'][ Atomic_Menu_Entry::SUBMENU_PROP ]['value'] ?? false,
			$entries
		);
		$this->assertSame( [ false, true, false, false ], $enabled );
		$this->assertSame( 'boolean', $entries[1]['settings'][ Atomic_Menu_Entry::SUBMENU_PROP ]['$$type'] );
		$this->assertSame( [ 'e-menu-item' ], array_column( $entries[1]['elements'], 'elType' ) );
	}

	public function test_menu_entries_size_to_their_content_instead_of_the_full_width_container_default() {
		// Arrange
		$entry = new \Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Entry\Atomic_Menu_Entry();

		// Act
		$styles = $entry->get_base_styles();
		$props = reset( $styles )['variants'][0]['props'];

		// Assert
		$this->assertSame( 'auto', $props['width']['value']['unit'] );
	}

	public function test_menu_items_base_styles__omits_width_so_collapse_default_applies() {
		// Arrange
		$items = new \Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Items\Atomic_Menu_Items();

		// Act
		$styles = $items->get_base_styles();
		$props = reset( $styles )['variants'][0]['props'];

		// Assert
		$this->assertArrayNotHasKey( 'width', $props );
	}

	public function test_get_config__menu_item_exposes_its_style_states() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$item_config = $this->get_config( 'e-menu-item' );

		// Assert.
		$this->assertSame(
			Atomic_Menu_Item::STYLE_STATES,
			array_column( $item_config['atomic_style_states'], 'value' )
		);

		foreach ( [ 'e-menu', 'e-menu-items', 'e-menu-entry' ] as $type ) {
			$this->assertSame( [], $this->get_config( $type )['atomic_style_states'], $type );
		}
	}

	public function test_get_selector_with_state__scopes_each_menu_item_state() {
		// Act & Assert.
		foreach ( Atomic_Menu_Item::STYLE_STATES as $state ) {
			$this->assertTrue( Style_States::is_valid_state( $state ), $state );
			$this->assertSame( ".menu-item.{$state}", Style_States::get_selector_with_state( '.menu-item', $state ), $state );
		}
	}

	public function test_get_config__exposes_style_tab_requirements_for_all_menu_layers() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		foreach ( array_merge( [ 'e-menu' ], self::LOCKED_TYPES ) as $type ) {
			// Act.
			$config = $this->get_config( $type );

			// Assert.
			$this->assertArrayNotHasKey( 'hide_design_tabs', $config['meta'], $type );
			$this->assertArrayHasKey( 'classes', $config['atomic_props_schema'], $type );
			$this->assertNotEmpty( $config['base_styles'], $type );
		}
	}

	public function test_get_config__has_id_control_and_render_outputs_custom_attributes_for_all_menu_layers() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		foreach ( array_merge( [ 'e-menu' ], self::LOCKED_TYPES ) as $type ) {
			// Act.
			$config = $this->get_config( $type );

			// Assert.
			$this->assertArrayHasKey( 'attributes', $config['atomic_props_schema'], $type );

			$settings_section = array_values( array_filter(
				$config['atomic_controls'],
				fn( $section ) => 'settings' === $section->get_id()
			) );
			$binds = array_map( fn( $item ) => $item->get_bind(), $settings_section[0]->get_items() ?? [] );
			$this->assertContains( '_cssid', $binds, $type );
			$this->assertCount( 1, $settings_section, $type );
		}

		$renderer = Template_Renderer::instance();
		$renderer->register( 'elementor/macros', ELEMENTOR_PATH . 'modules/atomic-widgets/elements/base/_macros.html.twig' );

		foreach ( [
			'menu' => 'atomic-menu/atomic-menu/atomic-menu.html.twig',
			'toggle' => 'atomic-menu/atomic-menu-toggle/atomic-menu-toggle.html.twig',
			'locked' => 'atomic-menu/base/atomic-menu-locked-element.html.twig',
		] as $name => $path ) {
			$renderer->register( "test/{$name}", ELEMENTOR_PATH . 'modules/atomic-widgets/elements/' . $path );

			$html = $renderer->render( "test/{$name}", [
				'id' => 'abc',
				'type' => 'e-menu',
				'tag' => 'div',
				'settings' => [ 'attributes' => 'data-test-attr="yes"' ],
				'base_styles' => [],
				'interactions' => [],
			] );

			$this->assertStringContainsString( 'data-test-attr="yes"', $html, $name );
		}
	}

	public function test_menu_registers_the_current_handler_without_alpine() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$menu = Plugin::$instance->elements_manager->get_element_types( 'e-menu' );

		// Act.
		$menu->register_frontend_handlers();
		$registered = wp_scripts()->registered['elementor-menu-current-handler'] ?? null;

		// Assert.
		$this->assertContains( 'elementor-menu-current-handler', $menu->get_script_depends() );
		$this->assertNotNull( $registered );
		$this->assertStringContainsString( 'js/menu-current-handler', $registered->src );
		$this->assertNotContains( 'elementor-alpinejs', $registered->deps );
	}

	public function test_menu_registers_the_current_preview_handler_without_alpine() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$menu = Plugin::$instance->elements_manager->get_element_types( 'e-menu' );

		// Act.
		$menu->register_frontend_handlers();
		$registered = wp_scripts()->registered['elementor-menu-current-preview-handler'] ?? null;

		// Assert.
		$this->assertNotNull( $registered );
		$this->assertStringContainsString( 'js/menu-current-preview-handler', $registered->src );
		$this->assertNotContains( 'elementor-alpinejs', $registered->deps );
	}

	public function test_rendered_menu_has_no_current_state_on_the_server() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$item = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'menuitem1',
			'elType' => 'e-menu-item',
			'settings' => [
				'link' => [
					'$$type' => 'link',
					'value' => [
						'destination' => [ '$$type' => 'url', 'value' => home_url( '/' ) ],
						'isTargetBlank' => [ '$$type' => 'boolean', 'value' => false ],
					],
				],
			],
			'elements' => [],
		] );

		// Act.
		ob_start();
		$item->print_element();
		$html = ob_get_clean();

		// Assert.
		$this->assertStringNotContainsString( 'e--current', $html );
		$this->assertStringNotContainsString( 'aria-current', $html );
	}

	public function test_rendered_menu_prints_the_current_bootstrap_right_after_the_nav() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$html = $this->render_empty_menu();

		// Assert.
		$this->assertMatchesRegularExpression( '#</nav>\s*' . preg_quote( Atomic_Menu::get_current_bootstrap_script(), '#' ) . '#', $html );
	}

	public function test_bootstrap_is_not_part_of_the_editor_config() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$config = $this->get_config( 'e-menu' );

		// Assert.
		$this->assertArrayNotHasKey( 'current_bootstrap', $config['template_context'] ?? [] );
		$this->assertStringNotContainsString( 'markPageLinks', wp_json_encode( $config ) );
	}

	public function test_current_bootstrap_script_has_no_ampersand_for_content_filters_to_rewrite() {
		// Arrange.
		$script = Atomic_Menu::get_current_bootstrap_script();

		// Assert.
		$this->assertStringStartsWith( '<script', $script );
		$this->assertStringNotContainsString( '&', $script );
	}

	public function test_current_bootstrap_script_takes_the_csp_nonce_from_wordpress() {
		// Arrange.
		add_filter( 'wp_inline_script_attributes', function ( $attributes ) {
			$attributes['nonce'] = 'abc123';

			return $attributes;
		} );

		// Act.
		$script = Atomic_Menu::get_current_bootstrap_script();

		// Assert.
		$this->assertStringStartsWith( '<script nonce="abc123"', $script );
	}

	public function test_rendered_menu_is_the_same_on_every_page() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->go_to( home_url( '/about/' ) );

		// Act.
		$about_page_html = $this->render_empty_menu();
		$this->go_to( home_url( '/contact/?ref=x' ) );
		$contact_page_html = $this->render_empty_menu();

		// Assert.
		$this->assertSame( $about_page_html, $contact_page_html );
	}

	private function render_empty_menu(): string {
		$menu = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'menu1',
			'elType' => 'e-menu',
			'settings' => [],
			'elements' => [],
		] );

		ob_start();
		$menu->print_element();

		return ob_get_clean();
	}

	public function test_default_content() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$children = $this->get_config( 'e-menu' )['default_children'];

		$this->assertSame( [ 'e-menu-items', 'e-menu-toggle' ], array_column( $children, 'elType' ) );

		$toggle = $children[1];
		$this->assertSame( [ 'e-menu-toggle-closed', 'e-menu-toggle-open' ], array_column( $toggle['elements'], 'elType' ) );
		$this->assertTrue( $toggle['elements'][0]['hydrateDefaultChildren'] );
		$this->assertTrue( $toggle['elements'][1]['hydrateDefaultChildren'] );

		$closed_children = $this->get_config( 'e-menu-toggle-closed' )['default_children'];
		$open_children = $this->get_config( 'e-menu-toggle-open' )['default_children'];
		$this->assertSame( 'icon', $closed_children[0]['settings']['svg']['$$type'] );
		$this->assertSame( 'fa-solid fa-bars', $closed_children[0]['settings']['svg']['value']['value']['value'] );
		$this->assertSame( 'fa-solid', $closed_children[0]['settings']['svg']['value']['library']['value'] );
		$this->assertSame( 'fa-solid fa-xmark', $open_children[0]['settings']['svg']['value']['value']['value'] );

		$entries = $children[0]['elements'];
		$this->assertCount( 4, $entries );
		$this->assertSame(
			[ 'Home', 'Services', 'About', 'Contact' ],
			array_map( fn( $entry ) => $entry['editor_settings']['title'], $entries )
		);

		foreach ( $entries as $entry ) {
			$this->assertSame( 'e-menu-entry', $entry['elType'] );
			$this->assertCount( 1, $entry['elements'] );
			$this->assertSame( 'e-menu-item', $entry['elements'][0]['elType'] );
			$this->assertCount( 1, $entry['elements'][0]['elements'] );
			$this->assertSame( 'e-paragraph', $entry['elements'][0]['elements'][0]['widgetType'] );
			$this->assertSame(
				$entry['editor_settings']['title'],
				$entry['elements'][0]['elements'][0]['settings']['paragraph']['value']
			);
		}

	}

	public function test_menu_name_defaults_to_menu() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$schema = $this->get_config( 'e-menu' )['atomic_props_schema'];

		$this->assertSame( 'Menu', $schema['menu-name']->get_default()['value'] );
	}

	public function test_rendered_html_structure() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$html = $this->render_menu();

		$document = new \DOMDocument();
		libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="utf-8" ?>' . $html );
		$xpath = new \DOMXPath( $document );

		$navs = $xpath->query( '//nav' );
		$this->assertSame( 1, $navs->length );
		$this->assertSame( 'Menu', $navs->item( 0 )->getAttribute( 'aria-label' ) );

		$this->assertSame( 1, $xpath->query( '//nav/ul' )->length );
		$this->assertSame( 4, $xpath->query( '//nav/ul/li' )->length );
		$this->assertSame( 4, $xpath->query( '//nav/ul/li/span' )->length );

		$texts = [];
		foreach ( $xpath->query( '//nav/ul/li/span' ) as $span ) {
			$texts[] = trim( $span->textContent );
		}
		$this->assertSame( [ 'Home', 'Services', 'About', 'Contact' ], $texts );

	}

	public function test_entry_without_item_content_is_not_rendered_on_the_frontend() {
		// Arrange
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act
		$html = $this->render_menu( [], null, true );

		// Assert
		$this->assertSame( 3, substr_count( $html, '<li' ) );
		$this->assertStringNotContainsString( 'Home', $html );
	}

	public function test_is_empty__ignores_submenu_layers_and_counts_only_item_content() {
		// Arrange
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$entry = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'entry1',
			'elType' => Atomic_Menu::ELEMENT_TYPE_ENTRY,
			'settings' => [],
			'elements' => [],
		] );
		$children_property = new \ReflectionProperty( \Elementor\Element_Base::class, 'children' );
		$children_property->setAccessible( true );
		$is_empty = new \ReflectionMethod( $entry, 'is_empty' );
		$is_empty->setAccessible( true );
		$item = fn ( array $children ) => $this->make_child_stub( Atomic_Menu::ELEMENT_TYPE_ITEM, $children );
		$layers = [
			$this->make_child_stub( Atomic_Menu::ELEMENT_TYPE_SUBMENU_TRIGGER, [ 'content' ] ),
			$this->make_child_stub( Atomic_Menu::ELEMENT_TYPE_SUBMENU, [ 'content' ] ),
		];

		// Act
		$children_property->setValue( $entry, array_merge( [ $item( [] ) ], $layers ) );
		$empty_item_with_layers = $is_empty->invoke( $entry );
		$children_property->setValue( $entry, array_merge( [ $item( [ 'content' ] ) ], $layers ) );
		$filled_item_with_layers = $is_empty->invoke( $entry );

		// Assert
		$this->assertTrue( $empty_item_with_layers );
		$this->assertFalse( $filled_item_with_layers );
	}

	private function make_child_stub( string $el_type, array $children ) {
		$stub = $this->createMock( \Elementor\Element_Base::class );
		$stub->method( 'get_data' )->willReturnCallback( fn ( $key = null ) => 'elType' === $key ? $el_type : null );
		$stub->method( 'get_children' )->willReturn( $children );

		return $stub;
	}

	public function test_entry_without_item_content_is_rendered_in_the_editor() {
		// Arrange
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		Plugin::$instance->editor->set_edit_mode( true );

		// Act
		$html = $this->render_menu( [], null, true );

		// Assert
		Plugin::$instance->editor->set_edit_mode( false );
		$this->assertSame( 4, substr_count( $html, '<li' ) );
	}

	public function test_rendered_aria_label_uses_menu_name() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$html = $this->render_menu( [
			'menu-name' => [
				'$$type' => 'string',
				'value' => 'Main "navigation"',
			],
		] );

		$document = new \DOMDocument();
		libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="utf-8" ?>' . $html );
		$nav = $document->getElementsByTagName( 'nav' )->item( 0 );

		$this->assertSame( 'Main "navigation"', $nav->getAttribute( 'aria-label' ) );
	}

	private function load_html( string $html ): \DOMXPath {
		$document = new \DOMDocument();
		libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="utf-8" ?>' . $html );

		return new \DOMXPath( $document );
	}

	public function test_menu_item_renders_as_anchor_with_url_destination() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$xpath = $this->load_html( $this->render_menu( [], [
			'$$type' => 'link',
			'value' => [
				'destination' => [
					'$$type' => 'url',
					'value' => 'https://example.com/home',
				],
				'isTargetBlank' => [
					'$$type' => 'boolean',
					'value' => true,
				],
			],
		] ) );

		$anchors = $xpath->query( '//nav/ul/li/a' );
		$this->assertSame( 1, $anchors->length );
		$this->assertSame( 'https://example.com/home', $anchors->item( 0 )->getAttribute( 'href' ) );
		$this->assertSame( '_blank', $anchors->item( 0 )->getAttribute( 'target' ) );
		$this->assertSame( 3, $xpath->query( '//nav/ul/li/span' )->length );
	}

	public function test_menu_item_link_to_a_page_resolves_to_its_permalink() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$page_id = self::factory()->post->create( [
			'post_type' => 'page',
			'post_title' => 'About us',
			'post_status' => 'publish',
		] );

		$xpath = $this->load_html( $this->render_menu( [], [
			'$$type' => 'link',
			'value' => [
				'destination' => [
					'$$type' => 'query',
					'value' => [
						'id' => [
							'$$type' => 'number',
							'value' => $page_id,
						],
					],
				],
			],
		] ) );

		$anchors = $xpath->query( '//nav/ul/li/a' );
		$this->assertSame( 1, $anchors->length );
		$this->assertSame( get_permalink( $page_id ), $anchors->item( 0 )->getAttribute( 'href' ) );
	}

	public function test_menu_item_without_link_stays_a_span() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$xpath = $this->load_html( $this->render_menu() );

		$this->assertSame( 0, $xpath->query( '//nav//a' )->length );
	}

	public function test_menu_settings_defaults() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$schema = $this->get_config( 'e-menu' )['atomic_props_schema'];

		$this->assertSame( 'click', $schema['open-submenus-on']->get_default()['value'] );
		$this->assertSame( 'tablet', $schema['collapse-breakpoint']->get_default()['value'] );
		$this->assertSame( 'one-per-level', $schema['collapsed-submenus']->get_default()['value'] );
		$this->assertSame( 'overlay', $schema['collapsed-position']->get_default()['value'] );
	}

	public function test_content_section__menu_name_comes_before_menu_items() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$content = $this->get_section( 'content' );

		// Assert.
		$items = $content['value']['items'];

		$this->assertSame( 'menu-name', $items[0]['value']['bind'] );
		$this->assertSame( 'menu-items', $items[1]['value']['type'] );
	}

	public function test_horizontal_scroll__prop_defaults_to_false_and_switch_sits_under_menu_items_in_content() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$schema = $this->get_config( 'e-menu' )['atomic_props_schema'];
		$content_items = $this->get_section( 'content' )['value']['items'];

		// Assert.
		$this->assertSame( 'horizontal-scroll', Atomic_Menu::HORIZONTAL_SCROLL_PROP );
		$this->assertArrayHasKey( Atomic_Menu::HORIZONTAL_SCROLL_PROP, $schema );

		$prop = $schema[ Atomic_Menu::HORIZONTAL_SCROLL_PROP ];
		$this->assertTrue( $prop->validate( Boolean_Prop_Type::generate( true ) ) );
		$this->assertTrue( $prop->validate( Boolean_Prop_Type::generate( false ) ) );
		$this->assertFalse( $prop->validate( String_Prop_Type::generate( 'true' ) ) );
		$this->assertSame(
			[
				'$$type' => 'boolean',
				'value' => false,
			],
			$prop->get_default()
		);

		$menu_items_index = array_search( 'menu-items', array_map( fn( $item ) => $item['value']['type'] ?? null, $content_items ), true );
		$this->assertIsInt( $menu_items_index );
		$this->assertArrayHasKey( $menu_items_index + 1, $content_items );

		$switch_control = $content_items[ $menu_items_index + 1 ];
		$this->assertSame( 'control', $switch_control['type'] );
		$this->assertSame( 'switch', $switch_control['value']['type'] );
		$this->assertSame( Atomic_Menu::HORIZONTAL_SCROLL_PROP, $switch_control['value']['bind'] );
		$this->assertSame( 'Horizontal scroll', $switch_control['value']['label'] );
	}

	public function test_render__horizontal_scroll_attribute_only_emitted_when_enabled() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$default_html = $this->render_menu();
		$disabled_html = $this->render_menu( [
			Atomic_Menu::HORIZONTAL_SCROLL_PROP => Boolean_Prop_Type::generate( false ),
		] );
		$enabled_html = $this->render_menu( [
			Atomic_Menu::HORIZONTAL_SCROLL_PROP => Boolean_Prop_Type::generate( true ),
		] );

		// Assert.
		$this->assertStringNotContainsString( 'data-e-horizontal-scroll', $default_html );
		$this->assertStringNotContainsString( 'data-e-horizontal-scroll', $disabled_html );

		$enabled_nav = $this->load_html( $enabled_html )->query( '//nav' )->item( 0 );
		$this->assertNotNull( $enabled_nav );
		$this->assertSame( 'true', $enabled_nav->getAttribute( 'data-e-horizontal-scroll' ) );
	}

	public function test_menu_settings__without_pro_holds_only_the_collapsed_menu_group() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$groups = $this->get_section( 'menu-settings' )['value']['items'];

		// Assert.
		$this->assertSame( [ 'Collapsed Menu' ], array_map( fn( $group ) => $group['value']['label'], $groups ) );
		$this->assertSame(
			[
				'collapse-breakpoint' => 'Collapse at',
				'collapsed-submenus' => 'Submenu behavior',
				'collapsed-position' => 'Menu position',
			],
			$this->get_group_labels( $groups[0] )
		);
	}

	public function test_menu_settings__with_the_pro_submenu_adds_the_submenus_group_first() {
		// Arrange.
		add_action(
			'elementor/elements/elements_registered',
			fn ( $elements_manager ) => $elements_manager->register_element_type( new class() extends \Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Item\Atomic_Menu_Item {
				public static function get_type() {
					return 'e-menu-submenu';
				}
			} )
		);

		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$groups = $this->get_section( 'menu-settings' )['value']['items'];

		// Assert.
		$this->assertSame( [ 'Submenus', 'Collapsed Menu' ], array_map( fn( $group ) => $group['value']['label'], $groups ) );
		$this->assertSame( [ 'open-submenus-on' => 'Open on' ], $this->get_group_labels( $groups[0] ) );
	}

	public function test_menu_item_controls__submenu_section_with_sentence_case_toggle() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$sections = json_decode( wp_json_encode( $this->get_config( 'e-menu-item' )['atomic_controls'] ), true );

		// Assert.
		$this->assertSame( [ 'Submenu', 'Settings' ], array_map( fn( $section ) => $section['value']['label'], $sections ) );
		$this->assertSame( 'Enable submenu', $sections[0]['value']['items'][0]['value']['label'] );
	}

	private function get_section( string $id ): array {
		$sections = json_decode( wp_json_encode( $this->get_config( 'e-menu' )['atomic_controls'] ), true );

		foreach ( $sections as $section ) {
			if ( $id === $section['value']['id'] ) {
				return $section;
			}
		}

		$this->fail( "Section {$id} not found." );
	}

	private function get_group_labels( array $group ): array {
		$labels = [];

		foreach ( $group['value']['items'] as $control ) {
			$labels[ $control['value']['bind'] ] = $control['value']['label'];
		}

		return $labels;
	}

	public function test_default_collapse_breakpoint_is_tablet_or_the_lowest_active_one() {
		$this->assertSame( 'tablet', Atomic_Menu::resolve_default_collapse_breakpoint( [ 'mobile', 'tablet', 'laptop' ] ) );
		$this->assertSame( 'mobile', Atomic_Menu::resolve_default_collapse_breakpoint( [ 'mobile', 'laptop' ] ) );
		$this->assertSame( 'tablet', Atomic_Menu::resolve_default_collapse_breakpoint( [] ) );
	}

	public function test_new_menu_stores_the_resolved_collapse_breakpoint_so_later_site_changes_do_not_move_it() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$base_settings = $this->get_config( 'e-menu' )['base_settings'];

		$this->assertSame( 'string', $base_settings['collapse-breakpoint']['$$type'] );
		$this->assertSame( Atomic_Menu::get_default_collapse_breakpoint(), $base_settings['collapse-breakpoint']['value'] );
		$this->assertArrayNotHasKey( 'collapsed-position', $base_settings );
	}

	public function test_collapse_css_hides_the_toggle_by_default_and_collapses_at_each_active_breakpoint() {
		$css = Atomic_Menu::get_collapse_css();
		$tablet = Plugin::$instance->breakpoints->get_active_breakpoints( 'tablet' )->get_value();

		$this->assertStringContainsString( '.e-menu[data-e-collapse] > .e-menu-toggle-base{display:none}', $css );
		$this->assertStringContainsString( "@media(scripting:enabled) and (max-width:{$tablet}px){.e-menu[data-e-collapse=\"tablet\"]", $css );
		$this->assertStringContainsString( '[data-e-collapsed-position="overlay"] > .e-menu-items-base{position:absolute', $css );
	}

	public function test_collapse_css__overlay_items_scroll_within_the_space_below_the_menu() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringContainsString( 'max-height:calc(100dvh - var(--e-menu-items-top,0px) - 16px);overflow-y:auto;overscroll-behavior:contain}', $css );
	}

	public function test_collapse_breakpoint_schema__accepts_desktop_and_none() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$prop_type = $this->get_config( 'e-menu' )['atomic_props_schema']['collapse-breakpoint'];

		// Act & Assert.
		$this->assertTrue( $prop_type->validate( [ '$$type' => 'string', 'value' => 'desktop' ] ) );
		$this->assertTrue( $prop_type->validate( [ '$$type' => 'string', 'value' => 'none' ] ) );
		$this->assertTrue( $prop_type->validate( [ '$$type' => 'string', 'value' => 'tablet' ] ) );
		$this->assertFalse( $prop_type->validate( [ '$$type' => 'string', 'value' => 'unknown' ] ) );
	}

	public function test_resolve_collapse_breakpoints__keeps_every_available_value() {
		// Act.
		$resolved = Atomic_Menu::resolve_collapse_breakpoints( [ 'mobile', 'tablet', 'laptop' ] );

		// Assert.
		$this->assertSame( 'mobile', $resolved['mobile'] );
		$this->assertSame( 'tablet', $resolved['tablet'] );
		$this->assertSame( 'laptop', $resolved['laptop'] );
		$this->assertSame( 'desktop', $resolved['desktop'] );
		$this->assertSame( 'none', $resolved['none'] );
	}

	public function test_resolve_collapse_breakpoints__a_removed_breakpoint_falls_to_the_next_smaller_one() {
		// Act.
		$resolved = Atomic_Menu::resolve_collapse_breakpoints( [ 'mobile', 'laptop' ] );

		// Assert.
		$this->assertSame( 'mobile', $resolved['mobile_extra'] );
		$this->assertSame( 'mobile', $resolved['tablet'] );
		$this->assertSame( 'mobile', $resolved['tablet_extra'] );
		$this->assertSame( 'laptop', $resolved['laptop'] );
	}

	public function test_resolve_collapse_breakpoints__falls_to_none_when_nothing_smaller_is_left() {
		// Act.
		$resolved = Atomic_Menu::resolve_collapse_breakpoints( [ 'tablet', 'laptop' ] );

		// Assert.
		$this->assertSame( 'none', $resolved['mobile'] );
		$this->assertSame( 'none', $resolved['mobile_extra'] );
		$this->assertSame( 'tablet', $resolved['tablet'] );
		$this->assertSame( 'desktop', $resolved['desktop'] );
	}

	public function test_resolve_collapse_breakpoints__with_no_active_breakpoints_only_desktop_and_none_remain() {
		// Act.
		$resolved = Atomic_Menu::resolve_collapse_breakpoints( [] );

		// Assert.
		$this->assertSame( 'none', $resolved['laptop'] );
		$this->assertSame( 'desktop', $resolved['desktop'] );
	}

	public function test_rendered_nav__keeps_desktop_and_none_as_the_collapse_breakpoint() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		foreach ( [ 'desktop', 'none' ] as $value ) {
			// Act.
			$html = $this->render_menu( [
				'collapse-breakpoint' => [
					'$$type' => 'string',
					'value' => $value,
				],
			] );

			// Assert.
			$this->assertSame( $value, $this->load_html( $html )->query( '//nav' )->item( 0 )->getAttribute( 'data-e-collapse' ) );
		}
	}

	public function test_rendered_nav__collapses_at_the_next_smaller_breakpoint_when_the_stored_one_is_no_longer_active() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->assertArrayNotHasKey( 'laptop', Plugin::$instance->breakpoints->get_active_breakpoints() );

		foreach ( [
			'laptop' => 'tablet',
			'tablet_extra' => 'tablet',
			'mobile_extra' => 'mobile',
		] as $stored => $effective ) {
			// Act.
			$html = $this->render_menu( [
				'collapse-breakpoint' => [
					'$$type' => 'string',
					'value' => $stored,
				],
			] );

			// Assert.
			$this->assertSame( $effective, $this->load_html( $html )->query( '//nav' )->item( 0 )->getAttribute( 'data-e-collapse' ), $stored );
		}
	}

	public function test_rendered_nav__keeps_a_stored_extra_breakpoint_while_it_is_active() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->activate_breakpoints( [ 'viewport_laptop' ] );

		try {
			// Act.
			$html = $this->render_menu( [
				'collapse-breakpoint' => [
					'$$type' => 'string',
					'value' => 'laptop',
				],
			] );
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame( 'laptop', $this->load_html( $html )->query( '//nav' )->item( 0 )->getAttribute( 'data-e-collapse' ) );
	}

	public function test_collapse_breakpoint_control__selects_the_resolved_option_for_a_breakpoint_that_is_no_longer_active() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$props = $this->get_collapse_breakpoint_control_props();

		// Assert.
		$this->assertSame( 'tablet', $props['fallbackValues']['laptop'] );
		$this->assertSame( 'tablet', $props['fallbackValues']['tablet_extra'] );
		$this->assertSame( 'mobile', $props['fallbackValues']['mobile_extra'] );

		foreach ( [ 'mobile', 'tablet', 'desktop', 'none' ] as $kept ) {
			$this->assertArrayNotHasKey( $kept, $props['fallbackValues'] );
		}
	}

	public function test_collapse_breakpoint_control__lists_the_active_breakpoints_then_desktop_and_none() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->activate_breakpoints( [ 'viewport_laptop' ] );

		try {
			// Act.
			$props = $this->get_collapse_breakpoint_control_props();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame(
			[ 'mobile', 'tablet', 'laptop', 'desktop', 'none' ],
			array_column( $props['options'], 'value' )
		);
		$this->assertArrayNotHasKey( 'laptop', $props['fallbackValues'] );
	}

	private function get_collapse_breakpoint_control_props(): array {
		$menu = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'menucontrols',
			'elType' => 'e-menu',
			'settings' => [],
			'elements' => [],
		] );

		$control = $this->find_control( $menu->get_atomic_controls(), 'collapse-breakpoint' );
		$this->assertNotNull( $control );

		return $control->get_props();
	}

	private function find_control( array $items, string $bind ) {
		foreach ( $items as $item ) {
			if ( method_exists( $item, 'get_bind' ) && $bind === $item->get_bind() ) {
				return $item;
			}

			if ( method_exists( $item, 'get_items' ) ) {
				$found = $this->find_control( $item->get_items(), $bind );

				if ( $found ) {
					return $found;
				}
			}
		}

		return null;
	}

	public function test_get_collapsible_breakpoints__keeps_the_contract_an_older_pro_reads() {
		// Arrange.
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet', 'viewport_laptop', 'viewport_widescreen' ] );

		try {
			// Act.
			$breakpoints = Atomic_Menu::get_collapsible_breakpoints();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame( [ 'mobile', 'tablet', 'laptop' ], array_keys( $breakpoints ) );

		foreach ( $breakpoints as $breakpoint ) {
			$this->assertSame( 'max', $breakpoint->get_direction() );
		}
	}

	public function test_props_schema__collapse_breakpoint_keeps_an_inactive_breakpoint_valid_for_stored_values() {
		// Arrange.
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet' ] );

		try {
			// Act.
			$laptop_valid = Atomic_Menu::get_props_schema()['collapse-breakpoint']->validate( [ '$$type' => 'string', 'value' => 'laptop' ] );
			$widescreen_valid = Atomic_Menu::get_props_schema()['collapse-breakpoint']->validate( [ '$$type' => 'string', 'value' => 'widescreen' ] );
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertTrue( $laptop_valid );
		$this->assertTrue( $widescreen_valid );
	}

	public function test_published_schema__collapse_breakpoint_offers_only_active_breakpoints() {
		// Arrange
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet' ] );

		try {
			// Act
			$published = Widget_Context_Helper::build_published_property_schema(
				'collapse-breakpoint',
				Atomic_Menu::get_props_schema()['collapse-breakpoint'],
				'e-menu'
			);
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert
		$this->assertSame( [ 'mobile', 'tablet', 'desktop', 'none' ], $published['enum'] );
	}

	public function test_get_data_for_save__keeps_a_stored_collapse_breakpoint_that_is_no_longer_active() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet' ] );

		try {
			$menu = new Atomic_Menu( [
				'id' => 'menu001',
				'elType' => 'e-menu',
				'widgetType' => 'e-menu',
				'settings' => [ 'collapse-breakpoint' => [ '$$type' => 'string', 'value' => 'laptop' ] ],
				'elements' => [],
			] );

			// Act.
			$data = $menu->get_data_for_save();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame( 'laptop', $data['settings']['collapse-breakpoint']['value'] );
	}

	public function test_collapse_breakpoint_enum__offers_every_breakpoint_key_whether_active_or_not() {
		// Arrange.
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet' ] );

		try {
			// Act.
			$choices = $this->collapse_breakpoint_enum();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame( [ 'mobile', 'mobile_extra', 'tablet', 'tablet_extra', 'laptop', 'desktop', 'widescreen', 'none' ], $choices );
	}

	private function collapse_breakpoint_enum(): array {
		return Atomic_Menu::get_props_schema()['collapse-breakpoint']->get_prop_type( String_Prop_Type::get_key() )->get_enum();
	}

	private function activate_breakpoints( array $keys ): void {
		$this->set_admin_user();

		$kit = Plugin::$instance->kits_manager->get_active_kit();
		$kit->set_settings( 'active_breakpoints', $keys );
		$kit->save( [ 'settings' => $kit->get_settings() ] );

		Plugin::$instance->documents->get( $kit->get_id(), false );
		Plugin::$instance->breakpoints->refresh();
	}

	public function test_get_config__stays_a_nested_templated_element_with_the_collapse_template_context() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$config = $this->get_config( 'e-menu' );

		// Assert.
		$this->assertTrue( $config['support_nesting'] );
		$this->assertNotEmpty( $config['twig_main_template'] );
		$this->assertNotEmpty( $config['twig_templates'] );
		$this->assertArrayHasKey( 'collapse_breakpoints', $config['template_context'] );
	}

	public function test_resolve_collapse_breakpoints__widescreen_falls_to_desktop_unless_the_site_has_it() {
		// Act.
		$without = Atomic_Menu::resolve_collapse_breakpoints( [ 'mobile', 'tablet' ] );
		$with = Atomic_Menu::resolve_collapse_breakpoints( [ 'mobile', 'tablet', 'widescreen' ] );

		// Assert.
		$this->assertSame( 'desktop', $without['widescreen'] );
		$this->assertSame( 'widescreen', $with['widescreen'] );
		$this->assertSame( 'desktop', $with['desktop'] );
	}

	public function test_widescreen__is_offered_and_collapses_at_every_width_while_desktop_stops_where_it_starts() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet', 'viewport_widescreen' ] );

		try {
			$widescreen_min = (int) Plugin::$instance->breakpoints->get_active_breakpoints( 'widescreen' )->get_value();

			// Act.
			$css = Atomic_Menu::get_collapse_css();
			$widths = Atomic_Menu::get_collapse_widths();
			$props = $this->get_collapse_breakpoint_control_props();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$this->assertSame( [ 'mobile', 'tablet', 'desktop', 'widescreen' ], array_keys( $widths ) );
		$this->assertSame( $widescreen_min - 1, $widths['desktop'] );
		$this->assertNull( $widths['widescreen'] );
		$this->assertStringContainsString( '@media(scripting:enabled) and (max-width:' . ( $widescreen_min - 1 ) . 'px){.e-menu[data-e-collapse="desktop"]', $css );
		$this->assertStringContainsString( '@media(scripting:enabled){.e-menu[data-e-collapse="widescreen"]', $css );
		$this->assertSame( [ 'mobile', 'tablet', 'desktop', 'widescreen', 'none' ], array_column( $props['options'], 'value' ) );
	}

	public function test_widescreen__is_not_offered_when_the_site_does_not_have_it() {
		// Act.
		$widths = Atomic_Menu::get_collapse_widths();

		// Assert.
		$this->assertArrayNotHasKey( 'widescreen', $widths );
		$this->assertNull( $widths['desktop'] );
	}

	public function test_editor_canvas_and_frontend_resolve_the_collapse_breakpoint_the_same_way() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$assert_both_agree = function ( array $expected ) {
			// The editor builds the canvas config once per load, so a changed breakpoint shows after a reload.
			$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

			$canvas_map = $this->get_config( 'e-menu' )['template_context']['collapse_breakpoints'];

			foreach ( $expected as $stored => $effective ) {
				$html = $this->render_menu( [
					'collapse-breakpoint' => [
						'$$type' => 'string',
						'value' => $stored,
					],
				] );

				// Assert.
				$this->assertSame( $effective, $canvas_map[ $stored ], "canvas: {$stored}" );
				$this->assertSame( $effective, $this->load_html( $html )->query( '//nav' )->item( 0 )->getAttribute( 'data-e-collapse' ), "frontend: {$stored}" );
			}
		};

		// Act & Assert.
		$assert_both_agree( [ 'laptop' => 'tablet', 'tablet' => 'tablet', 'mobile_extra' => 'mobile' ] );

		$this->activate_breakpoints( [ 'viewport_laptop', 'viewport_mobile_extra' ] );

		try {
			$assert_both_agree( [ 'laptop' => 'laptop', 'tablet' => 'tablet', 'mobile_extra' => 'mobile_extra' ] );
		} finally {
			$this->reset_breakpoints_to_default();
		}

		$assert_both_agree( [ 'laptop' => 'tablet', 'mobile_extra' => 'mobile' ] );
	}

	public function test_get_collapse_css__orders_the_blocks_from_the_smallest_breakpoint_to_desktop() {
		// Arrange.
		$this->activate_breakpoints( [ 'viewport_mobile_extra', 'viewport_tablet_extra', 'viewport_laptop' ] );

		try {
			// Act.
			$css = Atomic_Menu::get_collapse_css();
		} finally {
			$this->reset_breakpoints_to_default();
		}

		preg_match_all( '/\.e-menu\[data-e-collapse="(\w+)"\]:has\(> \.e-menu-toggle-base\)\{flex-wrap/', $css, $matches );

		// Assert.
		$this->assertSame(
			[ 'mobile', 'mobile_extra', 'tablet', 'tablet_extra', 'laptop', 'desktop' ],
			$matches[1]
		);
	}

	public function test_resolve_collapse_breakpoints__lists_the_keys_from_the_smallest_width_to_the_largest() {
		// Arrange.
		$default_widths = array_map(
			fn( array $config ) => $config['default_value'],
			Breakpoints_Manager::get_default_config()
		);

		// Act.
		$keys = array_diff( array_keys( Atomic_Menu::resolve_collapse_breakpoints( [] ) ), [ 'desktop', 'widescreen', 'none' ] );
		$widths = array_map( fn( string $key ) => $default_widths[ $key ], $keys );

		// Assert.
		$sorted = $widths;
		sort( $sorted );

		$this->assertSame( $sorted, $widths );
		$this->assertSame( [ 'desktop', 'widescreen', 'none' ], array_slice( array_keys( Atomic_Menu::resolve_collapse_breakpoints( [] ) ), -3 ) );
	}

	public function test_get_collapse_css__desktop_collapses_at_every_width_without_a_media_query() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$scope = '.e-menu[data-e-collapse="desktop"]:has(> .e-menu-toggle-base)';
		$this->assertStringContainsString( "{$scope} > .e-menu-toggle-base{display:flex;", $css );
		$this->assertStringContainsString( "{$scope} > .e-menu-items-base{display:none}", $css );
		$this->assertStringContainsString( "{$scope}[data-e-open=\"true\"] > .e-menu-items-base{display:flex}", $css );
		$this->assertStringContainsString( '@media(scripting:enabled){' . $scope, $css );
	}

	public function test_get_collapse_css__none_never_collapses() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringNotContainsString( 'data-e-collapse="none"', $css );
		$this->assertStringContainsString( '.e-menu[data-e-collapse] > .e-menu-toggle-base{display:none}', $css );
	}

	public function test_get_collapse_css__defaults_items_layout_in_every_collapsible_breakpoint_block() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$blocks = substr_count( $css, '@media(scripting:enabled)' );
		$this->assertGreaterThan( 1, $blocks );
		$this->assertSame( $blocks, substr_count( $css, '> .e-menu-items-base){flex-basis:auto;max-width:100vw}' ) );
		$this->assertSame( $blocks, substr_count( $css, '[data-e-collapsed-position="in-flow"]){flex-direction:column;align-items:flex-start}' ) );
	}

	public function test_get_collapse_css__gives_the_collapsed_items_an_opaque_background_and_room_under_the_toggle() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$blocks = substr_count( $css, '@media(scripting:enabled)' );
		$this->assertSame( $blocks, substr_count( $css, ':has(> .e-menu-toggle-base)) > ul.e-menu-items-base{background-color:#ffffff;margin-block-start:16px}' ) );
	}

	public function test_get_collapse_css__keeps_the_panel_defaults_one_step_below_the_items_styles() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertMatchesRegularExpression( '/:where\(\.e-menu\[data-e-collapse="[^"]+"\]:has\(> \.e-menu-toggle-base\)\) > ul\.e-menu-items-base\{background-color:#ffffff;margin-block-start:16px\}/', $css );
		$this->assertDoesNotMatchRegularExpression( '/\]:has\(> \.e-menu-toggle-base\) > \.e-menu-items-base\{[^}]*(background-color|margin-block-start)/', $css );
	}

	public function test_get_collapse_css__gives_the_collapsed_items_and_their_links_a_readable_text_color() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$blocks = substr_count( $css, '@media(scripting:enabled)' );
		$this->assertSame( $blocks, substr_count( $css, ' > ul.e-menu-items-base :is(a,span){color:#1a1a1a}' ) );
		$this->assertDoesNotMatchRegularExpression( '/\]:has\(> \.e-menu-toggle-base\) > \.e-menu-items-base[^{]*\{[^}]*[^-]color:/', $css );
	}

	public function test_get_collapse_css__leaves_the_expanded_items_unstyled() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$outside_collapse_blocks = substr( $css, 0, strpos( $css, '@media' ) );
		$this->assertNotEmpty( $outside_collapse_blocks );
		$this->assertStringNotContainsString( 'e-menu-items-base{background-color', $outside_collapse_blocks );
		$this->assertStringNotContainsString( 'margin-block-start', $outside_collapse_blocks );
	}

	public function test_get_collapse_css__uses_logical_properties_so_rtl_flips() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringContainsString( 'inset-inline-start:0', $css );
		$this->assertDoesNotMatchRegularExpression( '/[{;](left|right|margin-left|margin-right|padding-left|padding-right):/', $css );
	}

	public function test_get_config__menu_items_base_style_keeps_the_skeleton_without_a_flex_direction() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		// Act.
		$config = $this->get_config( 'e-menu-items' );

		// Assert.
		$props = $config['base_styles']['e-menu-items-base']['variants'][0]['props'];
		$this->assertArrayNotHasKey( 'flex-direction', $props );
		$this->assertSame( 'flex', $props['display']['value'] );
		$this->assertSame( 'wrap', $props['flex-wrap']['value'] );
		$this->assertSame( 'none', $props['list-style-type']['value'] );
		$this->assertSame( 16, $props['gap']['value']['size'] );
	}

	public function test_menu_items_base_styles__emits_breakpoint_scoped_collapsed_column_direction() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$collapsible = array_keys( Atomic_Menu::get_collapsible_breakpoints() );
		$tablet = (int) Plugin::$instance->breakpoints->get_active_breakpoints( 'tablet' )->get_value();

		// Act.
		$base_style = $this->get_config( 'e-menu-items' )['base_styles']['e-menu-items-base'];
		$rendered = Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( [ $base_style ] );

		// Assert.
		$variants = $base_style['variants'];
		$this->assertNull( $variants[0]['meta']['breakpoint'] );
		$this->assertArrayNotHasKey( 'flex-direction', $variants[0]['props'] );

		$desktop_css = Utils::decode_string( $variants[0]['custom_css']['raw'] ?? '', '' );
		$this->assertStringContainsString(
			'@media(scripting:enabled){:where(.e-menu[data-e-collapse="desktop"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}',
			$desktop_css
		);

		$variants_by_breakpoint = [];
		foreach ( $variants as $variant ) {
			$variant_css = Utils::decode_string( $variant['custom_css']['raw'] ?? '', '' );
			$this->assertStringNotContainsString( 'data-e-collapse="none"', $variant_css );

			$bp = $variant['meta']['breakpoint'] ?? null;
			if ( null !== $bp ) {
				$variants_by_breakpoint[ $bp ] = $variant;
			}
		}

		foreach ( $collapsible as $key ) {
			$this->assertArrayHasKey( $key, $variants_by_breakpoint );
			$variant_css = Utils::decode_string( $variants_by_breakpoint[ $key ]['custom_css']['raw'] ?? '', '' );
			$this->assertStringContainsString(
				"@media(scripting:enabled){:where(.e-menu[data-e-collapse=\"{$key}\"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}",
				$variant_css
			);
			$this->assertStringNotContainsString( 'width:max-content', $variant_css );
			$this->assertStringContainsString( ":where(.e-menu[data-e-collapse=\"{$key}\"]:has(> .e-menu-toggle-base)) > &{width:max-content;}", $desktop_css );
		}

		$this->assertStringContainsString(
			"@media(max-width:{$tablet}px){.elementor .e-menu-items-base{@media(scripting:enabled){:where(.e-menu[data-e-collapse=\"tablet\"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}",
			$rendered
		);
	}

	public function test_menu_items_base_styles__scopes_desktop_and_widescreen_below_widescreen_and_adds_widescreen_variant() {
		// Arrange.
		$this->activate_breakpoints( [ 'viewport_mobile', 'viewport_tablet', 'viewport_widescreen' ] );

		try {
			$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
			$desktop_max = (int) Plugin::$instance->breakpoints->get_active_breakpoints( 'widescreen' )->get_value() - 1;

			// Act.
			$base_style = $this->get_config( 'e-menu-items' )['base_styles']['e-menu-items-base'];
		} finally {
			$this->reset_breakpoints_to_default();
		}

		// Assert.
		$variants = $base_style['variants'];
		$desktop_css = Utils::decode_string( $variants[0]['custom_css']['raw'] ?? '', '' );
		$this->assertNull( $variants[0]['meta']['breakpoint'] );
		$this->assertStringContainsString(
			"@media(scripting:enabled) and (max-width:{$desktop_max}px){:where(.e-menu[data-e-collapse=\"desktop\"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}",
			$desktop_css
		);
		$this->assertStringContainsString(
			"@media(scripting:enabled) and (max-width:{$desktop_max}px){:where(.e-menu[data-e-collapse=\"widescreen\"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}",
			$desktop_css
		);

		$by_breakpoint = [];
		foreach ( array_slice( $variants, 1 ) as $variant ) {
			$by_breakpoint[ $variant['meta']['breakpoint'] ] = Utils::decode_string( $variant['custom_css']['raw'] ?? '', '' );
		}

		$this->assertArrayHasKey( 'widescreen', $by_breakpoint );
		$this->assertSame(
			'@media(scripting:enabled){:where(.e-menu[data-e-collapse="widescreen"]:has(> .e-menu-toggle-base)) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}}',
			$by_breakpoint['widescreen']
		);
	}

	public function test_menu_items_base_styles__wraps_by_default_and_resets_nowrap_in_collapsed_scopes() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$collapsible_keys = array_merge(
			array_keys( Atomic_Menu::get_collapsible_breakpoints() ),
			[ Atomic_Menu::COLLAPSE_DESKTOP ]
		);

		// Act.
		$base_style = $this->get_config( 'e-menu-items' )['base_styles']['e-menu-items-base'];
		$rendered = Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( [ $base_style ] );

		// Assert.
		$this->assertMatchesRegularExpression( '/^\.elementor \.e-menu-items-base\{[^{]*flex-wrap:wrap;/', $rendered );

		foreach ( $collapsible_keys as $key ) {
			$scope = Atomic_Menu::get_collapse_scope( $key );
			$this->assertStringContainsString(
				":where({$scope}) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}",
				$rendered,
				$key
			);
		}

		$this->assertStringNotContainsString( 'data-e-collapse="none"', $rendered );
	}

	public function test_menu_items_base_styles__horizontal_scroll_switches_to_nowrap_overflow_auto_before_collapsed_reset() {
		// Arrange.
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );
		$collapsible_keys = array_merge(
			array_keys( Atomic_Menu::get_collapsible_breakpoints() ),
			[ Atomic_Menu::COLLAPSE_DESKTOP ]
		);

		// Act.
		$base_style = $this->get_config( 'e-menu-items' )['base_styles']['e-menu-items-base'];
		$rendered = Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( [ $base_style ] );
		$desktop_block = preg_split( '/@media\((?:max|min)-width:/', $rendered, 2 )[0];

		// Assert.
		$horizontal_scroll_rule = ':where(.e-menu[data-e-horizontal-scroll="true"]) > &{flex-wrap:nowrap;overflow-x:auto;scroll-padding-inline:8px;}';
		$this->assertStringStartsWith( '.elementor .e-menu-items-base{', $desktop_block );
		$this->assertStringContainsString( $horizontal_scroll_rule, $desktop_block );

		$wrap_pos = strpos( $desktop_block, 'flex-wrap:wrap;' );
		$horizontal_scroll_pos = strpos( $desktop_block, $horizontal_scroll_rule );
		$first_collapse_pos = strpos( $desktop_block, ':where(.e-menu[data-e-collapse=' );
		$desktop_scope = Atomic_Menu::get_collapse_scope( Atomic_Menu::COLLAPSE_DESKTOP );
		$desktop_collapse_reset = ":where({$desktop_scope}) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}";
		$desktop_collapse_reset_pos = strpos( $desktop_block, $desktop_collapse_reset );

		$this->assertIsInt( $wrap_pos );
		$this->assertIsInt( $horizontal_scroll_pos );
		$this->assertIsInt( $first_collapse_pos );
		$this->assertIsInt( $desktop_collapse_reset_pos );
		$this->assertGreaterThan( $wrap_pos, $horizontal_scroll_pos );
		$this->assertLessThan( $first_collapse_pos, $horizontal_scroll_pos );
		$this->assertLessThan( $desktop_collapse_reset_pos, $horizontal_scroll_pos );

		foreach ( $collapsible_keys as $key ) {
			$scope = Atomic_Menu::get_collapse_scope( $key );
			$this->assertStringContainsString(
				":where({$scope}) > &{flex-direction:column;flex-wrap:nowrap;overflow-x:visible;}",
				$rendered,
				$key
			);
		}
	}

	public function test_get_collapse_css__defaults_items_layout_with_zero_specificity() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringNotContainsString( ':where(.e-menu-items-base)', $css );
		$this->assertStringContainsString( '{flex-basis:auto;max-width:100vw}', $css );
		$this->assertMatchesRegularExpression( '/:where\([^{]*> \.e-menu-items-base\)\{flex-basis:auto;max-width:100vw\}/', $css );
		$this->assertMatchesRegularExpression( '/:where\([^{]*\[data-e-collapsed-position="in-flow"\]\)\{flex-direction:column;align-items:flex-start\}/', $css );
		$this->assertStringNotContainsString( 'width:100%', $css );
		$this->assertDoesNotMatchRegularExpression( '/> \.e-menu-items-base\)?\{[^}]*flex-direction/', $css );
		$this->assertDoesNotMatchRegularExpression( '/> \.e-menu-items-base\{[^}]*(?:flex-basis|width|max-width)/', $css );
	}

	public function test_get_collapse_css__keeps_toggle_rules_forced() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringContainsString( '> .e-menu-toggle-base{display:flex;order:-1;flex:0 0 auto;width:auto;', $css );
	}

	public function test_rendered_toggle_is_a_labelled_button_after_the_items() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$xpath = $this->load_html( $this->render_menu() );

		$buttons = $xpath->query( '//nav/button[@type="button"]' );
		$this->assertSame( 1, $buttons->length );
		$this->assertSame( 'Open menu', $buttons->item( 0 )->getAttribute( 'aria-label' ) );
		$this->assertSame( 'Close menu', $buttons->item( 0 )->getAttribute( 'data-e-label-close' ) );
		$this->assertSame( 'false', $buttons->item( 0 )->getAttribute( 'aria-expanded' ) );
		$this->assertSame( 1, $xpath->query( '//nav/ul/following-sibling::button' )->length );
		$this->assertSame( 2, $xpath->query( '//nav/button/div' )->length );
	}

	public function test_rendered_nav_carries_the_collapse_settings() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$html = $this->render_menu( [
			'collapse-breakpoint' => [
				'$$type' => 'string',
				'value' => 'mobile',
			],
			'collapsed-position' => [
				'$$type' => 'string',
				'value' => 'in-flow',
			],
		] );

		$nav = $this->load_html( $html )->query( '//nav' )->item( 0 );

		$this->assertSame( 'mobile', $nav->getAttribute( 'data-e-collapse' ) );
		$this->assertSame( 'in-flow', $nav->getAttribute( 'data-e-collapsed-position' ) );
	}

	public function test_menu_saved_without_a_toggle_renders_no_toggle() {
		$this->register_elements_with_experiment( Experiments_Manager::STATE_ACTIVE );

		$seq = 0;
		$tree = $this->expand( [
			'elType' => 'e-menu',
			'settings' => [],
			'elements' => [ $this->get_config( 'e-menu' )['default_children'][0] ],
		], $seq );

		$instance = Plugin::$instance->elements_manager->create_element_instance( $tree );

		ob_start();
		$instance->print_element();
		$xpath = $this->load_html( ob_get_clean() );

		$this->assertSame( 0, $xpath->query( '//nav/button' )->length );
	}

	public function test_custom_aria_label_attribute_replaces_the_default_label() {
		// Arrange
		$dir = ELEMENTOR_PATH . 'modules/atomic-widgets/elements/atomic-menu/';
		$renderer = Template_Renderer::instance();
		$renderer->register( 'elementor/macros', ELEMENTOR_PATH . 'modules/atomic-widgets/elements/base/_macros.html.twig' );
		$renderer->register( 'test/toggle', $dir . 'atomic-menu-toggle/atomic-menu-toggle.html.twig' );

		// Act
		$html = $renderer->render( 'test/toggle', [
			'id' => 'abc',
			'type' => 'e-menu-toggle',
			'interaction_id' => 'abc',
			'base_styles' => [ 'base' => 'e-menu-toggle-base' ],
			'settings' => [
				'attributes' => 'aria-label="Site navigation"',
			],
		] );

		// Assert
		$button = $this->load_html( $html )->query( '//button' )->item( 0 );
		$this->assertSame( 'Site navigation', $button->getAttribute( 'aria-label' ) );
		$this->assertSame( 'true', $button->getAttribute( 'data-e-custom-label' ) );
		$this->assertSame( '', $button->getAttribute( 'data-e-label-open' ) );
	}

	public function test_render__falls_back_to_resolved_default_breakpoint_when_setting_missing() {
		// Arrange.
		$menu = new Atomic_Menu( [ 'id' => 'm1', 'settings' => [], 'elType' => 'e-menu' ] );

		// Act.
		ob_start();
		$menu->print_element();
		$html = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( 'data-e-collapse="' . Atomic_Menu::get_default_collapse_breakpoint() . '"', $html );
	}

	public function test_collapse_css_only_collapses_menus_that_have_a_toggle() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();
		$tablet = Plugin::$instance->breakpoints->get_active_breakpoints( 'tablet' )->get_value();

		// Assert.
		$this->assertStringContainsString( "@media(scripting:enabled) and (max-width:{$tablet}px){.e-menu[data-e-collapse=\"tablet\"]:has(> .e-menu-toggle-base)", $css );
		$this->assertStringNotContainsString( '.e-menu[data-e-collapse="tablet"] > .e-menu-items-base{display:none', $css );
		$this->assertStringContainsString( '.e-menu[data-e-collapse="tablet"]:has(> .e-menu-toggle-base) > .e-menu-items-base{display:none', $css );
	}

	public function test_collapse_css_applies_only_when_scripting_is_enabled() {
		// Act.
		$css = Atomic_Menu::get_collapse_css();

		// Assert.
		$this->assertStringNotContainsString( '@media(max-width', $css );
		$this->assertStringContainsString( '@media(scripting:enabled) and (max-width:', $css );
	}

	/**
	 * @dataProvider custom_label_attribute_provider
	 */
	public function test_custom_label_attribute_forms( string $attributes, bool $is_custom ) {
		// Arrange.
		$renderer = Template_Renderer::instance();
		$renderer->register( 'elementor/macros', ELEMENTOR_PATH . 'modules/atomic-widgets/elements/base/_macros.html.twig' );
		$renderer->register( 'test/toggle', ELEMENTOR_PATH . 'modules/atomic-widgets/elements/atomic-menu/atomic-menu-toggle/atomic-menu-toggle.html.twig' );

		// Act.
		$html = $renderer->render( 'test/toggle', [
			'id' => 'abc',
			'type' => 'e-menu-toggle',
			'interaction_id' => 'abc',
			'base_styles' => [ 'base' => 'e-menu-toggle-base' ],
			'settings' => [ 'attributes' => $attributes ],
		] );

		// Assert.
		$button = $this->load_html( $html )->query( '//button' )->item( 0 );
		$this->assertSame( $is_custom ? 'true' : '', $button->getAttribute( 'data-e-custom-label' ) );
	}

	public function custom_label_attribute_provider(): array {
		return [
			'plain' => [ 'aria-label="Site navigation"', true ],
			'upper case' => [ 'ARIA-LABEL="Site navigation"', true ],
			'spaced' => [ 'aria-label = "Site navigation"', true ],
			'labelledby' => [ 'aria-labelledby="heading"', true ],
			'after another attribute' => [ 'data-x="1" aria-label="Site"', true ],
			'unrelated attribute' => [ 'data-aria-label-x="1"', false ],
		];
	}

	public function test_entry_base_styles__lays_out_content_as_a_row() {
		// Arrange.
		$entry = new Atomic_Menu_Entry( [ 'id' => 'e1', 'elType' => 'e-menu-entry' ] );
		$method = new \ReflectionMethod( $entry, 'define_base_style_props' );
		$method->setAccessible( true );

		// Act.
		$styles = $method->invoke( $entry );

		// Assert.
		$this->assertSame( 'flex', $styles['display']['value'] );
		$this->assertSame( 'center', $styles['align-items']['value'] );
	}

	public function test_entry_base_styles__prevents_shrinking_and_clamps_to_container_width() {
		// Arrange.
		$entry = new Atomic_Menu_Entry();

		// Act.
		$base_styles = $entry->get_base_styles();
		$props = reset( $base_styles )['variants'][0]['props'];
		$rendered = Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( $base_styles );

		// Assert.
		$this->assertSame( 'flex', $props['display']['value'] );
		$this->assertSame( 'center', $props['align-items']['value'] );
		$this->assertSame( [ 'size' => 4, 'unit' => 'px' ], $props['gap']['value'] );
		$this->assertSame( [ 'size' => '', 'unit' => 'auto' ], $props['width']['value'] );

		$this->assertArrayHasKey( 'flex', $props );
		$this->assertSame( 'flex', $props['flex']['$$type'] );
		$this->assertSame( 0, $props['flex']['value']['flexShrink']['value'] );
		$this->assertSame( [ 'size' => '', 'unit' => 'auto' ], $props['flex']['value']['flexBasis']['value'] );

		$this->assertArrayHasKey( 'max-width', $props );
		$this->assertSame( 'size', $props['max-width']['$$type'] );
		$this->assertSame( [ 'size' => 100, 'unit' => '%' ], $props['max-width']['value'] );

		$this->assertStringContainsString( '.elementor .e-menu-entry-base{', $rendered );
		$this->assertStringContainsString( 'flex:0 0 auto;', $rendered );
		$this->assertStringContainsString( 'max-width:100%;', $rendered );
		$this->assertStringContainsString(
			':where(.e-menu[data-e-horizontal-scroll="true"] > .e-menu-items-base) > &{max-width:none;}',
			$rendered
		);
		$this->assertStringContainsString(
			':where(' . Atomic_Menu::get_collapse_scope( Atomic_Menu::COLLAPSE_DESKTOP ) . ' > .e-menu-items-base) > &{max-width:100%;}',
			$rendered
		);
	}

	public function test_entry_base_styles__keeps_collapsed_max_width_in_desktop_variant_for_all_breakpoints() {
		// Arrange.
		$entry = new Atomic_Menu_Entry();
		$widths = Atomic_Menu::get_collapse_widths();

		// Act.
		$base_styles = $entry->get_base_styles();
		$variants = reset( $base_styles )['variants'];

		// Assert — no breakpoint variants are emitted so collapsed max-width stays in desktop base CSS (before author desktop styles).
		$this->assertCount( 1, $variants );
		$this->assertNull( $variants[0]['meta']['breakpoint'] );

		$desktop_css = base64_decode( $variants[0]['custom_css']['raw'] );
		$horizontal_scroll_rule = ':where(.e-menu[data-e-horizontal-scroll="true"] > .e-menu-items-base) > &{max-width:none;}';
		$horizontal_scroll_pos = strpos( $desktop_css, $horizontal_scroll_rule );

		$this->assertIsInt( $horizontal_scroll_pos );

		foreach ( $widths as $key => $max_width ) {
			$scope = Atomic_Menu::get_collapse_scope( $key );
			$condition = Atomic_Menu::get_collapse_media_condition( $max_width );
			$collapsed_rule = "{$condition}{:where({$scope} > .e-menu-items-base) > &{max-width:100%;}}";
			$collapsed_pos = strpos( $desktop_css, $collapsed_rule );

			$this->assertIsInt( $collapsed_pos, "Expected collapsed max-width rule for breakpoint '{$key}' in desktop base styles." );
			$this->assertGreaterThan( $horizontal_scroll_pos, $collapsed_pos );
		}
	}

	public function test_widget_descriptions__state_the_rules_an_agent_needs_to_build_a_valid_menu() {
		// Arrange
		$menu = Atomic_Menu::$widget_description;
		$items = Atomic_Menu_Items::$widget_description;
		$entry = Atomic_Menu_Entry::$widget_description;

		// Act & Assert
		$this->assertStringContainsString( 'at least one e-menu-entry', $menu );
		$this->assertStringContainsString( 'locked', $menu );
		$this->assertStringContainsString( 'e-menu-submenu-trigger', $menu );
		$this->assertStringContainsString( 'collapse-breakpoint', $menu );
		$this->assertStringContainsString( '&:current-ancestor', $menu );
		$this->assertStringContainsString( 'needs at least one', $items );
		$this->assertStringContainsString( 'exactly one e-menu-item', $entry );
		$this->assertStringContainsString( 'submenu to true', $entry );
	}
}
