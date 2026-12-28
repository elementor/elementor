<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Atomic_Paragraph;

use Elementor\Modules\AtomicWidgets\Elements\Base\Atomic_Widget_Base;
use Elementor\Modules\AtomicWidgets\Controls\Section;
use Elementor\Modules\AtomicWidgets\Controls\Types\Link_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Html_Tag_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Has_Template;
use Elementor\Modules\AtomicWidgets\Elements\Base\Html_Tag_Computer;
use Elementor\Modules\AtomicWidgets\Elements\Base\Phrasing_Content;
use Elementor\Modules\AtomicWidgets\Elements\Promotions\Has_Ally_Promotion_Notice;
use Elementor\Modules\AtomicWidgets\PropTypes\Classes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Attributes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Inline_Editing_Control;
use Elementor\Modules\Components\PropTypes\Overridable_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Atomic_Paragraph extends Atomic_Widget_Base {
	use Has_Template;
	use Has_Ally_Promotion_Notice;

	const LINK_BASE_STYLE_KEY = 'link-base';

	public static $widget_description = 'Display a paragraph with customizable tag, styles, and link options.';

	public static function get_element_type(): string {
		return 'e-paragraph';
	}

	public function get_title() {
		return esc_html__( 'Paragraph', 'elementor' );
	}

	public function get_keywords() {
		return [ 'ato', 'atom', 'atoms', 'atomic', 'paragraph', 'text', 'content' ];
	}

	public function get_icon() {
		return 'eicon-paragraph';
	}

	public static function html_tag_follows_link(): bool {
		return false;
	}

	public static function get_computed_html_tag( array $settings ): string {
		$tag = Html_Tag_Computer::compute( $settings, 'p', [
			Html_Tag_Computer::FOLLOW_LINK_OPTION => static::html_tag_follows_link(),
		] );

		// Inside a heading, paragraph, inline or button container the text has to be inline.
		return Phrasing_Content::resolve_child_tag( $tag );
	}

	protected static function define_props_schema(): array {
		return array_merge( [
			'classes' => Classes_Prop_Type::make()
				->default( [] ),

			'paragraph' => Escaped_Html_Prop_Type::make()
				->default( __( 'Type your paragraph here', 'elementor' ) )
				->description( 'The text content of the paragraph.' )
				->alias( 'text', 'content' ),

			'tag' => String_Prop_Type::make()
				->enum( [ 'p', 'span' ] )
				->default( 'p' )
				->description( 'The HTML tag for the paragraph element. One of: p or span. Do not use heading or div tags. Use span when the paragraph sits inside a container whose tag is h1-h6, p, span or button (one heading or paragraph made of parts).' ),

			'link' => Link_Prop_Type::make(),

			'attributes' => Attributes_Prop_Type::make()->meta( Overridable_Prop_Type::ignore() ),
		], static::get_ally_promotion_notice_prop_schema() );
	}

	protected function define_atomic_controls(): array {
		$paragraph_control = Inline_Editing_Control::bind_to( 'paragraph' )
			->set_placeholder( __( 'Type your paragraph here', 'elementor' ) )
			->set_label( __( 'Paragraph', 'elementor' ) );
		$promotion = $this->get_ally_promotion_trigger();

		if ( $promotion ) {
			$paragraph_control->set_promotion( $promotion )->set_meta( [ 'layout' => 'custom' ] );
		}

		return [
			Section::make()
				->set_label( __( 'Content', 'elementor' ) )
				->set_id( 'content' )
				->set_items( [ $paragraph_control ] ),
			Section::make()
				->set_label( __( 'Settings', 'elementor' ) )
				->set_id( 'settings' )
				->set_items( $this->get_settings_controls() ),
		];
	}

	protected function get_settings_controls(): array {
		return [
			Html_Tag_Control::bind_to( 'tag' )
				->set_options([
					[
						'value' => 'p',
						'label' => 'p',
					],
					[
						'value' => 'span',
						'label' => 'span',
					],
				])
				->set_label( __( 'Tag', 'elementor' ) ),
			Link_Control::bind_to( 'link' )
				->set_placeholder( __( 'Type or paste your URL', 'elementor' ) )
				->set_label( __( 'Link', 'elementor' ) )
				->set_meta( [
					'topDivider' => true,
				] ),
			Text_Control::bind_to( '_cssid' )
				->set_label( __( 'ID', 'elementor' ) )
				->set_meta( $this->get_css_id_control_meta() ),
		];
	}

	protected function define_base_styles(): array {
		$margin_value = Size_Prop_Type::generate( [
			'unit' => 'px',
			'size' => 0 ,
		] );

		return [
			'base' => Style_Definition::make()
				->add_variant(
					Style_Variant::make()
						->add_prop( 'margin', $margin_value )
				),
			self::LINK_BASE_STYLE_KEY => Style_Definition::make()
				->add_variant(
					Style_Variant::make()
						->add_prop( 'all', 'unset' )
						->add_prop( 'cursor', 'pointer' )
				),
		];
	}

	protected function get_templates(): array {
		return [
			'elementor/elements/atomic-paragraph' => __DIR__ . '/atomic-paragraph.html.twig',
		];
	}

	public function render_markdown(): string {
		$settings = $this->get_atomic_settings();
		$content = $settings['paragraph'] ?? '';

		if ( empty( $content ) ) {
			return '';
		}

		return \Elementor\Modules\MarkdownRender\Html_To_Markdown::convert( $content );
	}
}
