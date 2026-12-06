<?php
namespace Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu;

use Elementor\Modules\AtomicWidgets\Controls\Section;
use Elementor\Modules\AtomicWidgets\Utils\Menu_Element_Types;
use Elementor\Core\Breakpoints\Breakpoint;
use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Modules\AtomicWidgets\Controls\Types\Elements\Menu_Items_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Entry\Atomic_Menu_Entry;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Item\Atomic_Menu_Item;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Items\Atomic_Menu_Items;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Toggle\Atomic_Menu_Toggle;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Toggle_Closed\Atomic_Menu_Toggle_Closed;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Toggle_Open\Atomic_Menu_Toggle_Open;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Submenu_Entitlement;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Paragraph\Atomic_Paragraph;
use Elementor\Modules\AtomicWidgets\Elements\Base\Atomic_Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Has_Element_Template;
use Elementor\Modules\AtomicWidgets\PropTypes\Attributes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Classes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\Components\PropTypes\Overridable_Prop_Type;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Atomic_Menu extends Atomic_Element_Base {
	use Has_Element_Template;

	const BASE_STYLE_KEY = 'base';
	const ELEMENT_TYPE_MENU = Menu_Element_Types::MENU;
	const ELEMENT_TYPE_ITEMS = Menu_Element_Types::ITEMS;
	const ELEMENT_TYPE_ENTRY = Menu_Element_Types::ENTRY;
	const ELEMENT_TYPE_ITEM = Menu_Element_Types::ITEM;
	const ELEMENT_TYPE_TOGGLE = Menu_Element_Types::TOGGLE;
	const ELEMENT_TYPE_TOGGLE_CLOSED = Menu_Element_Types::TOGGLE_CLOSED;
	const ELEMENT_TYPE_TOGGLE_OPEN = Menu_Element_Types::TOGGLE_OPEN;
	const ELEMENT_TYPE_SUBMENU_TRIGGER = Menu_Element_Types::SUBMENU_TRIGGER;
	const ELEMENT_TYPE_SUBMENU = Menu_Element_Types::SUBMENU;

	const POSITION_OVERLAY = 'overlay';
	const POSITION_IN_FLOW = 'in-flow';
	const SUBMENU_TRIGGER_CLICK = 'click';
	const SUBMENU_TRIGGER_HOVER = 'hover';
	const COLLAPSE_DESKTOP = 'desktop';
	const COLLAPSE_NONE = 'none';
	const COLLAPSED_SUBMENUS_ONE = 'one-per-level';
	const COLLAPSED_SUBMENUS_MULTIPLE = 'multiple';
	const DEFAULT_SUBMENU_ENTRY = 'products';

	public static $widget_description = 'Create a navigation menu. Structure: e-menu contains e-menu-items (a list of e-menu-entry, each holding one e-menu-item that accepts any V4 element; with Elementor Pro, an entry whose submenu setting is true also holds an e-menu-submenu-trigger and an e-menu-submenu). e-menu also holds one e-menu-toggle with an e-menu-toggle-closed and an e-menu-toggle-open, each holding an e-svg icon. Nesting: e-menu > e-menu-items > e-menu-entry > e-menu-item > (e-heading, e-paragraph or other content), and e-menu > e-menu-toggle > (e-menu-toggle-closed > e-svg, e-menu-toggle-open > e-svg). The structural shells (e-menu-items, e-menu-toggle and its two states) are locked: they cannot be removed or reordered, only filled. An e-menu-item has no text of its own; its label is the child text widget, and its link is the e-menu-item link prop. Collapse behavior on smaller screens is set by the e-menu props. Desktop first: bare style declarations are the desktop base and breakpoint blocks only override below it, so give e-menu-items its row layout and the labels a contrasting color as bare declarations, never only inside @media blocks. Collapsed styling: set collapse-breakpoint explicitly and style inside the matching @media(--<breakpoint>) block; never set flex-direction on the e-menu-items base unless that block resets it to column, because a local direction overrides the collapsed layout. In that block give e-menu-items flex-direction column, a background, padding and gap, give the e-menu itself flex-grow 1 and justify-content flex-end (the overlay panel is as wide as the e-menu, which otherwise shrinks to the toggle in a header row), give entries and items width 100%, and give header siblings such as buttons white-space nowrap and flex-shrink 0. Style the open and closed toggle icons too. Treat the collapsed e-menu-items panel as its own designed surface (border, border-radius, box-shadow, background, a small margin-top from the header), even when the expanded menu has none.';

	public function __construct( $data = [], $args = null ) {
		parent::__construct( $data, $args );
		$this->meta( 'is_container', true );
		$this->meta( 'is_compound', true );
	}

	public static function get_type() {
		return self::ELEMENT_TYPE_MENU;
	}

	public static function get_element_type(): string {
		return self::ELEMENT_TYPE_MENU;
	}

	public function get_title() {
		return esc_html__( 'Menu', 'elementor' );
	}

	public function get_keywords() {
		return [ 'ato', 'atom', 'atoms', 'atomic', 'nav', 'navigation' ];
	}

	public function get_icon() {
		return 'eicon-nav-menu';
	}

	public static function get_computed_html_tag( array $settings ): string {
		return 'nav';
	}

	protected static function define_props_schema(): array {
		return [
			'classes' => Classes_Prop_Type::make()
				->default( [] ),
			'menu-name' => String_Prop_Type::make()
				->default( esc_html__( 'Menu', 'elementor' ) )
				->description( 'Accessible label of the nav element.' ),
			'open-submenus-on' => String_Prop_Type::make()
				->enum( [ self::SUBMENU_TRIGGER_CLICK, self::SUBMENU_TRIGGER_HOVER ] )
				->default( self::SUBMENU_TRIGGER_CLICK )
				->description( 'How submenus open on a wide screen. One of: click or hover.' ),
			'collapse-breakpoint' => String_Prop_Type::make()
				->enum( self::get_collapse_breakpoint_keys() )
				->default( Breakpoints_Manager::BREAKPOINT_KEY_TABLET )
				->description( 'The breakpoint at and below which the menu items collapse behind the toggle. Desktop collapses at every width; none never collapses.' ),
			'collapsed-submenus' => String_Prop_Type::make()
				->enum( [ self::COLLAPSED_SUBMENUS_ONE, self::COLLAPSED_SUBMENUS_MULTIPLE ] )
				->default( self::COLLAPSED_SUBMENUS_ONE )
				->description( 'How many submenus can stay open in the collapsed menu. One of: one-per-level or multiple.' ),
			'collapsed-position' => String_Prop_Type::make()
				->enum( [ self::POSITION_OVERLAY, self::POSITION_IN_FLOW ] )
				->default( self::POSITION_OVERLAY )
				->description( 'Whether the collapsed items float over the page (overlay) or push it down (in-flow).' ),
			'attributes' => Attributes_Prop_Type::make()->meta( Overridable_Prop_Type::ignore() ),
		];
	}

	/**
	 * Breakpoints the menu can collapse at: the active ones that apply from their width downwards.
	 *
	 * @return Breakpoint[] keyed by breakpoint key, widest last.
	 */
	public static function get_collapsible_breakpoints(): array {
		$breakpoints = Plugin::$instance->breakpoints ?? null;

		if ( ! $breakpoints ) {
			return [];
		}

		$eligible = array_filter(
			$breakpoints->get_active_breakpoints(),
			fn( Breakpoint $breakpoint ) => 'max' === $breakpoint->get_direction()
		);

		uasort( $eligible, fn( Breakpoint $a, Breakpoint $b ) => $a->get_value() <=> $b->get_value() );

		return $eligible;
	}

	private static function get_widescreen_breakpoint(): ?Breakpoint {
		$breakpoints = Plugin::$instance->breakpoints ?? null;

		return $breakpoints
			? $breakpoints->get_active_breakpoints( Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN )
			: null;
	}

	/**
	 * Every collapse choice the site can use right now, apart from none.
	 */
	private static function get_available_collapse_keys(): array {
		$keys = array_keys( self::get_collapsible_breakpoints() );
		$keys[] = self::COLLAPSE_DESKTOP;

		if ( self::get_widescreen_breakpoint() ) {
			$keys[] = Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN;
		}

		return $keys;
	}

	/**
	 * The widest screen, in px, at which each available choice still collapses the menu; null means every width.
	 * Desktop stops where Widescreen starts, so with Widescreen on the site only Widescreen collapses at every width.
	 *
	 * @return array<string, int|null> keyed by choice, from the smallest screen to the largest.
	 */
	public static function get_collapse_widths(): array {
		$widths = [];

		foreach ( self::get_collapsible_breakpoints() as $key => $breakpoint ) {
			if ( self::COLLAPSE_DESKTOP === $key || Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN === $key ) {
				continue;
			}

			$widths[ $key ] = (int) $breakpoint->get_value();
		}

		$widescreen = self::get_widescreen_breakpoint();

		$widths[ self::COLLAPSE_DESKTOP ] = $widescreen ? (int) $widescreen->get_value() - 1 : null;

		if ( $widescreen ) {
			$widths[ Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN ] = null;
		}

		return $widths;
	}

	private static function get_collapse_breakpoint_keys(): array {
		return array_merge( self::get_collapse_scale(), [ self::COLLAPSE_NONE ] );
	}

	/**
	 * Every collapse choice from the smallest screen to the largest. Desktop is the base device, and Widescreen, when the site has it, is wider than Desktop.
	 */
	private static function get_collapse_scale(): array {
		return [
			Breakpoints_Manager::BREAKPOINT_KEY_MOBILE,
			Breakpoints_Manager::BREAKPOINT_KEY_MOBILE_EXTRA,
			Breakpoints_Manager::BREAKPOINT_KEY_TABLET,
			Breakpoints_Manager::BREAKPOINT_KEY_TABLET_EXTRA,
			Breakpoints_Manager::BREAKPOINT_KEY_LAPTOP,
			self::COLLAPSE_DESKTOP,
			Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN,
		];
	}

	/**
	 * Maps every stored value to the breakpoint it collapses at on this site: itself while it is available, otherwise the
	 * next smaller available one, and none when nothing smaller is left. The stored value is never rewritten.
	 */
	public static function resolve_collapse_breakpoints( array $available ): array {
		$available[] = self::COLLAPSE_DESKTOP;
		$resolved = [];
		$fallback = self::COLLAPSE_NONE;

		foreach ( self::get_collapse_scale() as $key ) {
			if ( in_array( $key, $available, true ) ) {
				$fallback = $key;
			}

			$resolved[ $key ] = $fallback;
		}

		$resolved[ self::COLLAPSE_NONE ] = self::COLLAPSE_NONE;

		return $resolved;
	}

	public static function get_default_collapse_breakpoint(): string {
		return self::resolve_default_collapse_breakpoint( array_keys( self::get_collapsible_breakpoints() ) );
	}

	public static function resolve_default_collapse_breakpoint( array $available ): string {
		if ( empty( $available ) || in_array( Breakpoints_Manager::BREAKPOINT_KEY_TABLET, $available, true ) ) {
			return Breakpoints_Manager::BREAKPOINT_KEY_TABLET;
		}

		return reset( $available );
	}

	private static function get_collapse_fallback_values(): array {
		return array_filter(
			self::resolve_collapse_breakpoints( self::get_available_collapse_keys() ),
			fn( string $resolved, string $stored ) => $resolved !== $stored,
			ARRAY_FILTER_USE_BOTH
		);
	}

	private function get_collapse_breakpoint_options(): array {
		$options = [];

		foreach ( self::get_collapsible_breakpoints() as $key => $breakpoint ) {
			$options[] = [
				'value' => $key,
				'label' => $breakpoint->get_label(),
			];
		}

		$options[] = [
			'value' => self::COLLAPSE_DESKTOP,
			'label' => __( 'Desktop', 'elementor' ),
		];

		$widescreen = self::get_widescreen_breakpoint();

		if ( $widescreen ) {
			$options[] = [
				'value' => Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN,
				'label' => $widescreen->get_label(),
			];
		}

		$options[] = [
			'value' => self::COLLAPSE_NONE,
			'label' => __( 'None', 'elementor' ),
		];

		return $options;
	}

	/**
	 * CSS that collapses the items behind the toggle, one block per breakpoint the site has.
	 * Lives in a stylesheet (not in the element's atomic styles) because the breakpoint is a setting of
	 * the menu, not a style of it, and the widths are the site's own.
	 * The items' layout defaults sit in `:where()` so anything the author sets on the items overrides them.
	 */
	public static function get_collapse_css(): string {
		$menu = '.e-menu[data-e-collapse]';
		$toggle = '.e-menu-toggle-base';
		$items = '.e-menu-items-base';

		$css = [
			"{$menu} > {$toggle}{display:none}",
			'.e-menu-toggle-closed-base,.e-menu-toggle-open-base{--e-svg-width:24px;--e-svg-height:24px}',
			".e-menu[data-e-open=\"true\"] > {$toggle} .e-menu-toggle-closed-base{display:none}",
			".e-menu:not([data-e-open=\"true\"]) > {$toggle} .e-menu-toggle-open-base{display:none}",
		];

		$conditions = [];

		foreach ( self::get_collapse_widths() as $key => $max_width ) {
			$conditions[ $key ] = null === $max_width
				? '@media(scripting:enabled)'
				: "@media(scripting:enabled) and (max-width:{$max_width}px)";
		}

		foreach ( $conditions as $key => $condition ) {
			$scope = ".e-menu[data-e-collapse=\"{$key}\"]:has(> {$toggle})";

			$css[] = "{$condition}{"
				. "{$scope}{flex-wrap:wrap;position:relative}"
				. "{$scope} > {$toggle}{display:flex;order:-1;flex:0 0 auto;width:auto;align-items:center;justify-content:center}"
				. "{$scope} > {$items}{display:none}"
				. ":where({$scope} > {$items}){flex-direction:column;flex-basis:100%;width:100%}"
				. "{$scope}[data-e-open=\"true\"] > {$items}{display:flex}"
				. "{$scope}[data-e-collapsed-position=\"overlay\"] > {$items}{position:absolute;top:100%;inset-inline-start:0;z-index:10}"
				. '}';
		}

		return implode( '', $css );
	}

	protected function define_atomic_controls(): array {
		return [
			Section::make()
				->set_label( __( 'Content', 'elementor' ) )
				->set_id( 'content' )
				->set_items( [
					Menu_Items_Control::make()
						->set_label( __( 'Menu items', 'elementor' ) )
						->set_meta( [
							'layout' => 'custom',
						] ),
					Text_Control::bind_to( 'menu-name' )
						->set_label( __( 'Menu name', 'elementor' ) ),
				] ),
			Section::make()
				->set_label( __( 'Menu Settings', 'elementor' ) )
				->set_id( 'menu-settings' )
				->set_items( [
					Select_Control::bind_to( 'open-submenus-on' )
						->set_label( __( 'Open submenus on', 'elementor' ) )
						->set_options( [
							[
								'value' => self::SUBMENU_TRIGGER_CLICK,
								'label' => __( 'Click', 'elementor' ),
							],
							[
								'value' => self::SUBMENU_TRIGGER_HOVER,
								'label' => __( 'Hover', 'elementor' ),
							],
						] ),
					Select_Control::bind_to( 'collapse-breakpoint' )
						->set_label( __( 'Collapse at breakpoint', 'elementor' ) )
						->set_options( $this->get_collapse_breakpoint_options() )
						->set_fallback_values( self::get_collapse_fallback_values() ),
					Select_Control::bind_to( 'collapsed-submenus' )
						->set_label( __( 'Collapsed submenus', 'elementor' ) )
						->set_options( [
							[
								'value' => self::COLLAPSED_SUBMENUS_ONE,
								'label' => __( 'One open per level', 'elementor' ),
							],
							[
								'value' => self::COLLAPSED_SUBMENUS_MULTIPLE,
								'label' => __( 'Multiple open', 'elementor' ),
							],
						] ),
					Select_Control::bind_to( 'collapsed-position' )
						->set_label( __( 'Collapsed menu position', 'elementor' ) )
						->set_options( [
							[
								'value' => self::POSITION_OVERLAY,
								'label' => __( 'Overlay', 'elementor' ),
							],
							[
								'value' => self::POSITION_IN_FLOW,
								'label' => __( 'In flow', 'elementor' ),
							],
						] ),
				] ),
			Section::make()
				->set_label( __( 'Settings', 'elementor' ) )
				->set_id( 'settings' )
				->set_items( [
					Text_Control::bind_to( '_cssid' )
						->set_label( __( 'ID', 'elementor' ) )
						->set_meta( $this->get_css_id_control_meta() ),
				] ),
		];
	}

	protected function define_base_settings(): array {
		return [
			'collapse-breakpoint' => String_Prop_Type::generate( self::get_default_collapse_breakpoint() ),
		];
	}

	public function should_apply_base_settings_on_create(): bool {
		return true;
	}

	protected function define_base_styles(): array {
		return [
			static::BASE_STYLE_KEY => Style_Definition::make()
				->add_variant(
					Style_Variant::make()
						->add_props( [
							'display' => String_Prop_Type::generate( 'flex' ),
							'padding' => Size_Prop_Type::generate( [
								'size' => 0,
								'unit' => 'px',
							] ),
						] )
				),
		];
	}

	protected function get_template_extra_context(): array {
		return [
			'default_collapse_breakpoint' => self::get_default_collapse_breakpoint(),
			'collapse_breakpoints' => self::resolve_collapse_breakpoints( self::get_available_collapse_keys() ),
		];
	}

	protected function define_allowed_child_types() {
		return [ self::ELEMENT_TYPE_ITEMS, self::ELEMENT_TYPE_TOGGLE ];
	}

	private function get_default_entry_names(): array {
		return [
			'home' => esc_html__( 'Home', 'elementor' ),
			self::DEFAULT_SUBMENU_ENTRY => esc_html__( 'Products', 'elementor' ),
			'about' => esc_html__( 'About', 'elementor' ),
			'contact' => esc_html__( 'Contact', 'elementor' ),
		];
	}

	protected function define_default_children() {
		$entries = [];
		$has_submenu_example = ! Submenu_Entitlement::is_locked();

		foreach ( $this->get_default_entry_names() as $key => $name ) {
			$entry_settings = $has_submenu_example && self::DEFAULT_SUBMENU_ENTRY === $key
				? [ Atomic_Menu_Entry::SUBMENU_PROP => Boolean_Prop_Type::generate( true ) ]
				: [];

			$entries[] = Atomic_Menu_Entry::generate()
				->settings( $entry_settings )
				->editor_settings( [ 'title' => $name ] )
				->children( [
					Atomic_Menu_Item::generate()
						->children( [
							Atomic_Paragraph::generate()
								->settings( [
									'paragraph' => Escaped_Html_Prop_Type::generate( $name ),
									'tag' => String_Prop_Type::generate( 'span' ),
								] )
								->build(),
						] )
						->build(),
				] )
				->build();
		}

		return [
			Atomic_Menu_Items::generate()
				->children( $entries )
				->build(),
			Atomic_Menu_Toggle::generate()
				->children( [
					Atomic_Menu_Toggle_Closed::generate()
						->hydrate_default_children( true )
						->build(),
					Atomic_Menu_Toggle_Open::generate()
						->hydrate_default_children( true )
						->build(),
				] )
				->build(),
		];
	}

	public function get_script_depends() {
		$global_depends = parent::get_script_depends();

		if ( Plugin::$instance->preview->is_preview_mode() ) {
			return array_merge( $global_depends, [ 'elementor-menu-handler', 'elementor-menu-current-handler', 'elementor-menu-preview-handler', 'elementor-menu-current-preview-handler' ] );
		}

		return array_merge( $global_depends, [ 'elementor-menu-handler', 'elementor-menu-current-handler' ] );
	}

	public function register_frontend_handlers() {
		$assets_url = ELEMENTOR_ASSETS_URL;
		$min_suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		foreach ( [ 'menu-handler', 'menu-preview-handler' ] as $handle ) {
			wp_register_script(
				"elementor-{$handle}",
				"{$assets_url}js/{$handle}{$min_suffix}.js",
				[ Frontend_Assets_Loader::FRONTEND_HANDLERS_HANDLE, Frontend_Assets_Loader::ALPINEJS_HANDLE ],
				ELEMENTOR_VERSION,
				true
			);
		}

		foreach ( [ 'menu-current-handler', 'menu-current-preview-handler' ] as $handle ) {
			wp_register_script(
				"elementor-{$handle}",
				"{$assets_url}js/{$handle}{$min_suffix}.js",
				[ Frontend_Assets_Loader::FRONTEND_HANDLERS_HANDLE ],
				ELEMENTOR_VERSION,
				true
			);
		}
	}

	protected function get_templates(): array {
		return [
			'elementor/elements/atomic-menu' => __DIR__ . '/atomic-menu.html.twig',
		];
	}
}
