<?php
namespace Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg_Compact_Demo;

use Elementor\Modules\AtomicWidgets\Controls\Section;
use Elementor\Modules\AtomicWidgets\Controls\Types\Svg_Control;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Svg\Atomic_Svg;
use Elementor\Modules\AtomicWidgets\Elements\Base\Atomic_Widget_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Has_Template;
use Elementor\Modules\AtomicWidgets\Elements\Base\Html_Tag_Computer;
use Elementor\Modules\AtomicWidgets\PropTypes\Classes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Icon_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Svg_Src_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Atomic_Svg_Compact_Demo extends Atomic_Widget_Base {
	use Has_Template;

	const BASE_STYLE_KEY = 'base';

	/**
	 * Stored when the user picks "None": an explicit "no icon" value, so `null`/unset keeps meaning
	 * "use the default icon" everywhere else in the editor and renderer.
	 */
	const SVG_NONE_VALUE = 'none';

	public static $widget_description = 'Internal widget for testing the compact SVG media control.';

	public static function get_element_type(): string {
		return 'e-svg-compact-demo';
	}

	public function get_title() {
		return esc_html__( 'SVG icon (compact test)', 'elementor' );
	}

	public function get_keywords() {
		return [ 'ato', 'atom', 'atoms', 'atomic', 'svg', 'icon', 'vector', 'compact', 'demo' ];
	}

	public function get_icon() {
		return 'eicon-svg';
	}

	public static function get_computed_html_tag( array $settings ): string {
		return Html_Tag_Computer::compute( $settings, 'div' );
	}

	protected static function define_props_schema(): array {
		return [
			'classes' => Classes_Prop_Type::make()->default( [] ),
			'svg' => Union_Prop_Type::create_from(
				Svg_Src_Prop_Type::make()->default_url( Atomic_Svg::DEFAULT_SVG_URL )
			)
				->add_prop_type( Icon_Prop_Type::make() )
				->add_prop_type( String_Prop_Type::make()->enum( [ self::SVG_NONE_VALUE ] ) ),
		];
	}

	protected function define_atomic_controls(): array {
		return [
			Section::make()
				->set_label( esc_html__( 'Content', 'elementor' ) )
				->set_id( 'content' )
				->set_items( [
					Svg_Control::bind_to( 'svg' )
						->set_label( __( 'Icon', 'elementor' ) )
						->set_control_variant( 'compact' ),
				] ),
		];
	}

	protected function define_base_styles(): array {
		$display_value = String_Prop_Type::generate( 'inline-block' );

		return [
			self::BASE_STYLE_KEY => Style_Definition::make()
				->add_variant(
					Style_Variant::make()
						->add_prop( 'display', $display_value )
				),
		];
	}

	protected function get_templates(): array {
		return [
			'elementor/elements/atomic-svg-compact-demo' => __DIR__ . '/atomic-svg-compact-demo.html.twig',
		];
	}

	public function render_markdown(): string {
		return '';
	}
}
