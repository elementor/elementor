<?php

namespace Elementor\Testing\Modules\AtomicWidgets;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Paragraph\Atomic_Paragraph;
use Elementor\Modules\AtomicWidgets\Elements\Base\Container_Html_Tag;
use Elementor\Modules\AtomicWidgets\Elements\Div_Block\Div_Block;
use Elementor\Modules\AtomicWidgets\Elements\Flexbox\Flexbox;
use Elementor\Modules\AtomicWidgets\Elements\Grid\Grid;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Flexbox and Div block containers that are one heading made of parts (ED-27130).
 */
class Test_Container_Text_Tags extends Elementor_Test_Base {

	/**
	 * @dataProvider containers_data_provider
	 */
	public function test_schema__offers_heading_and_inline_tags( string $class ) {
		// Act.
		$tag_prop_type = $class::get_props_schema()['tag'];

		// Assert.
		foreach ( [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span', 'div', 'section', 'nav', 'a', 'button' ] as $tag ) {
			$this->assertTrue( $tag_prop_type->validate( String_Prop_Type::generate( $tag ) ), "{$class} refuses {$tag}" );
		}

		foreach ( [ 'p', 'ul' ] as $tag ) {
			$this->assertFalse( $tag_prop_type->validate( String_Prop_Type::generate( $tag ) ), "{$class} accepts {$tag}" );
		}
	}

	public function test_schema__grid_keeps_its_layout_tags() {
		// Act.
		$tag_prop_type = Grid::get_props_schema()['tag'];

		// Assert.
		$this->assertFalse( $tag_prop_type->validate( String_Prop_Type::generate( 'h2' ) ) );
	}

	public function test_control__lists_layout_tags_then_headings_and_inline() {
		// Act.
		$values = array_column( Container_Html_Tag::get_options(), 'value' );

		// Assert.
		$this->assertSame(
			[ 'div', 'header', 'section', 'article', 'aside', 'footer', 'main', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span' ],
			$values
		);
	}

	public function test_render__heading_container_gets_the_heading_default_style_and_leaves_its_children_as_set() {
		// Arrange.
		$instance = new Flexbox( [
			'id' => 'headline',
			'elType' => Flexbox::get_element_type(),
			'settings' => [ 'tag' => String_Prop_Type::generate( 'h2' ) ],
		] );
		$instance->add_child( $this->make_widget( 'before', Atomic_Paragraph::get_element_type(), [ 'tag' => String_Prop_Type::generate( 'span' ) ] ) );
		$instance->add_child( $this->make_widget( 'after', Atomic_Paragraph::get_element_type() ) );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<h2', $html );
		$this->assertStringContainsString( 'e-default-h2', $html );
		$this->assertStringContainsString( '<span', $html );
		$this->assertStringContainsString( '<p', $html, 'Children keep the tag they were given.' );
	}

	/**
	 * @dataProvider button_containers_data_provider
	 */
	public function test_render__button_container_does_not_submit_a_form( string $class ) {
		// Arrange.
		$instance = new $class( [
			'id' => 'cta',
			'elType' => $class::get_element_type(),
			'settings' => [ 'tag' => String_Prop_Type::generate( 'button' ) ],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<button', $html );
		$this->assertStringContainsString( 'type="button"', $html );
	}

	/**
	 * @dataProvider button_containers_data_provider
	 */
	public function test_render__custom_type_attribute_wins_over_the_button_type( string $class ) {
		// Arrange.
		add_filter( 'elementor/atomic-widgets/render/settings', fn ( $settings ) => array_merge( $settings, [ 'attributes' => 'type="submit"' ] ) );
		$instance = new $class( [
			'id' => 'submit',
			'elType' => $class::get_element_type(),
			'settings' => [ 'tag' => String_Prop_Type::generate( 'button' ) ],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert: the browser keeps the first of two attributes with the same name.
		$this->assertStringContainsString( 'type="submit"', $html );
		$this->assertLessThan( strpos( $html, 'type="button"' ), strpos( $html, 'type="submit"' ) );
	}

	public function test_render__action_link_button_keeps_its_markup() {
		// Arrange.
		$instance = new Div_Block( [
			'id' => 'action',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'tag' => String_Prop_Type::generate( 'button' ),
				'link' => [
					'href' => 'https://example.com',
					'tag' => 'button',
				],
			],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<button', $html );
		$this->assertStringNotContainsString( 'type="button"', $html );
	}

	public function containers_data_provider(): array {
		return [
			'flexbox' => [ Flexbox::class ],
			'div block' => [ Div_Block::class ],
		];
	}

	public function button_containers_data_provider(): array {
		return array_merge( $this->containers_data_provider(), [
			'grid' => [ Grid::class ],
		] );
	}

	private function make_widget( string $id, string $type, array $settings = [] ): array {
		return [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => $type,
			'settings' => $settings,
		];
	}

	private function render( $instance ): string {
		ob_start();
		$instance->print_element();

		return trim( ob_get_clean() );
	}
}
