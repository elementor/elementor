<?php
namespace Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu_Entry;

use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Modules\AtomicWidgets\ChildrenDependencies\Child_Dependency;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Base\Atomic_Menu_Locked_Element;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Submenu_Entitlement;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\PropDependencies\Manager as Dependency_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Flex_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\AtomicWidgets\Utils\Element_Position;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Atomic_Menu_Entry extends Atomic_Menu_Locked_Element {
	const SUBMENU_PROP = 'submenu';

	public static $widget_description = 'One row of the menu inside e-menu-items. Holds exactly one e-menu-item, which carries the label, link and content, and cannot be deleted or moved out. Setting submenu to true adds an e-menu-submenu-trigger and an e-menu-submenu, an Elementor Pro feature that is refused and reset when the license does not allow creating Submenus; existing Submenus stay editable. Setting it back to false removes both layers, and while it is true the trigger and Submenu cannot be deleted or moved. The last entry of a Menu cannot be deleted.';

	public function get_meta(): array {
		return array_merge( parent::get_meta(), [
			'submenu_entitlement' => [
				'locked' => Submenu_Entitlement::is_locked(),
				'promotion' => Submenu_Entitlement::get_promotion(),
			],
		] );
	}

	public static function get_type() {
		return 'e-menu-entry';
	}

	public function get_title() {
		return esc_html__( 'Menu entry', 'elementor' );
	}

	public function get_icon() {
		return 'eicon-nav-menu';
	}

	public static function get_computed_html_tag( array $settings ): string {
		return 'li';
	}

	protected static function define_props_schema(): array {
		return array_merge( parent::define_props_schema(), [
			self::SUBMENU_PROP => Boolean_Prop_Type::make()
				->default( false )
				->meta( 'pro', true )
				->description( 'Whether the entry has a submenu. Requires Elementor Pro; without it the submenu renders nothing. When true the entry holds an e-menu-submenu-trigger and an e-menu-submenu after its e-menu-item.' ),
		] );
	}

	public function print_content() {
		if ( ! Plugin::$instance->editor->is_edit_mode() && $this->is_empty() ) {
			return;
		}

		parent::print_content();
	}

	private function is_empty(): bool {
		foreach ( $this->get_children() as $child ) {
			if ( Atomic_Menu::ELEMENT_TYPE_ITEM === $child->get_data( 'elType' ) && ! empty( $child->get_children() ) ) {
				return false;
			}
		}

		return true;
	}

	protected function define_allowed_child_types() {
		return [
			Atomic_Menu::ELEMENT_TYPE_ITEM,
			Atomic_Menu::ELEMENT_TYPE_SUBMENU_TRIGGER,
			Atomic_Menu::ELEMENT_TYPE_SUBMENU,
		];
	}

	protected function define_children_dependencies(): array {
		return [
			$this->submenu_layer( Atomic_Menu::ELEMENT_TYPE_SUBMENU_TRIGGER, Atomic_Menu::ELEMENT_TYPE_ITEM ),
			$this->submenu_layer( Atomic_Menu::ELEMENT_TYPE_SUBMENU, Atomic_Menu::ELEMENT_TYPE_SUBMENU_TRIGGER ),
		];
	}

	private function submenu_layer( string $child_type, string $after_type ): Child_Dependency {
		return Child_Dependency::for( $child_type )
			->when(
				Dependency_Manager::make()->where( [
					'operator' => 'eq',
					'path' => [ self::SUBMENU_PROP ],
					'value' => true,
				] )
			)
			->position( Element_Position::after_type( $after_type ) )
			->stash( true )
			->default_model(
				Element_Builder::make( $child_type )
					->is_locked( true )
					->hydrate_default_children( true )
					->build()
			);
	}

	protected function define_base_styles(): array {
		$desktop_variant = $this->make_base_style_variant();
		$widths = Atomic_Menu::get_collapse_widths();
		$desktop_rules = [
			':where(.e-menu[data-e-horizontal-scroll="true"] > .e-menu-items-base) > &{max-width:none;}',
		];
		$breakpoint_variants = [];

		foreach ( $widths as $key => $max_width ) {
			$scope = Atomic_Menu::get_collapse_scope( $key );
			$condition = Atomic_Menu::get_collapse_media_condition( $max_width );
			$rule = ":where({$scope} > .e-menu-items-base) > &{max-width:100%;}";

			if ( Atomic_Menu::COLLAPSE_DESKTOP === $key ) {
				$desktop_rules[] = "{$condition}{{$rule}}";
				continue;
			}

			if ( Breakpoints_Manager::BREAKPOINT_KEY_WIDESCREEN === $key ) {
				$below_widescreen = Atomic_Menu::get_collapse_media_condition( $widths[ Atomic_Menu::COLLAPSE_DESKTOP ] ?? null );
				$desktop_rules[] = "{$below_widescreen}{{$rule}}";
			}

			$breakpoint_variants[] = Style_Variant::make()
				->set_breakpoint( $key )
				->set_custom_css( Atomic_Menu::get_collapse_media_condition( null ) . "{{$rule}}" );
		}

		$desktop_variant->set_custom_css( implode( '', $desktop_rules ) );

		$definition = Style_Definition::make()->add_variant( $desktop_variant );

		foreach ( $breakpoint_variants as $variant ) {
			$definition->add_variant( $variant );
		}

		return [
			static::BASE_STYLE_KEY => $definition,
		];
	}

	protected function define_base_style_props(): array {
		return [
			'display' => String_Prop_Type::generate( 'flex' ),
			'align-items' => String_Prop_Type::generate( 'center' ),
			'gap' => Size_Prop_Type::generate( [
				'size' => 4,
				'unit' => 'px',
			] ),
			'flex' => Flex_Prop_Type::generate( [
				'flexShrink' => Number_Prop_Type::generate( 0 ),
				'flexBasis' => Size_Prop_Type::generate( [
					'size' => '',
					'unit' => 'auto',
				] ),
			] ),
			'width' => Size_Prop_Type::generate( [
				'size' => '',
				'unit' => 'auto',
			] ),
			'max-width' => Size_Prop_Type::generate( [
				'size' => 100,
				'unit' => '%',
			] ),
		];
	}
}
