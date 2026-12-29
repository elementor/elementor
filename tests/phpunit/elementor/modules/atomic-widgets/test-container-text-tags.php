<?php

namespace Elementor\Testing\Modules\AtomicWidgets;

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Heading\Atomic_Heading;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Paragraph\Atomic_Paragraph;
use Elementor\Modules\AtomicWidgets\Elements\Div_Block\Div_Block;
use Elementor\Modules\AtomicWidgets\Elements\Flexbox\Flexbox;
use Elementor\Modules\AtomicWidgets\Elements\Grid\Grid;
use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Containers that are a heading, paragraph, inline part or button (ED-27130).
 */
class Test_Container_Text_Tags extends Elementor_Test_Base {

	/**
	 * @dataProvider containers_data_provider
	 */
	public function test_schema__offers_heading_paragraph_inline_and_button_tags( string $class ) {
		// Act.
		$schema_prop_type = $class::get_props_schema()['tag'];
		$tag_prop_type = Html_Tag_Prop_Type::find_tag_prop_type( $schema_prop_type );

		// Assert.
		$this->assertInstanceOf( Html_Tag_Prop_Type::class, $tag_prop_type );
		$this->assertTrue( $schema_prop_type->validate( Html_Tag_Prop_Type::generate( 'h2' ) ) );

		foreach ( [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span', 'button' ] as $tag ) {
			$this->assertContains( $tag, $tag_prop_type->get_enum(), "{$class} is missing {$tag}" );
			$this->assertTrue( $tag_prop_type->validate( Html_Tag_Prop_Type::generate( $tag ) ) );
		}

		$this->assertFalse( $tag_prop_type->validate( Html_Tag_Prop_Type::generate( 'ul' ) ) );
	}

	public function test_prop_type__accepts_a_string_typed_tag_and_saves_it_with_its_own_type() {
		// Arrange: the schema's prop type, wrapped in a union, is what saving validates against.
		$tag_prop_type = Flexbox::get_props_schema()['tag'];
		$legacy_value = String_Prop_Type::generate( 'section' );

		// Act.
		$is_valid = $tag_prop_type->validate( $legacy_value );
		$sanitized = $tag_prop_type->sanitize( $legacy_value );

		// Assert.
		$this->assertTrue( $is_valid );
		$this->assertSame( [ '$$type' => 'html-tag', 'value' => 'section' ], $sanitized );
	}

	public function test_render__heading_container_renders_its_parts_inline() {
		// Arrange.
		$instance = new Flexbox( [
			'id' => 'headline',
			'elType' => Flexbox::get_element_type(),
			'settings' => [ 'tag' => Html_Tag_Prop_Type::generate( 'h2' ) ],
		] );
		$instance->add_child( $this->make_widget( 'before', Atomic_Paragraph::get_element_type() ) );
		$instance->add_child( [
			'id' => 'words',
			'elType' => Div_Block::get_element_type(),
			'settings' => [],
			'elements' => [
				$this->make_widget( 'word', Atomic_Heading::get_element_type(), [ 'tag' => String_Prop_Type::generate( 'h3' ) ] ),
			],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<h2', $html );
		$this->assertSame( 1, substr_count( $html, '<h2' ) );
		$this->assertStringNotContainsString( '<div', $html );
		$this->assertStringNotContainsString( '<p', $html );
		$this->assertStringNotContainsString( '<h3', $html );
		$this->assertSame( 3, substr_count( $html, '<span' ) );
	}

	public function test_render__heading_container_keeps_the_look_of_a_div() {
		// Arrange.
		$instance = new Div_Block( [
			'id' => 'sentence',
			'elType' => Div_Block::get_element_type(),
			'settings' => [ 'tag' => Html_Tag_Prop_Type::generate( 'p' ) ],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<p', $html );
		$this->assertStringContainsString( 'e-default-div', $html );
		$this->assertStringNotContainsString( 'e-default-p', $html );
	}

	public function test_render__button_container_is_a_plain_button_with_inline_parts() {
		// Arrange.
		$instance = new Flexbox( [
			'id' => 'cta',
			'elType' => Flexbox::get_element_type(),
			'settings' => [ 'tag' => Html_Tag_Prop_Type::generate( 'button' ) ],
		] );
		$instance->add_child( [
			'id' => 'inner-button',
			'elType' => Div_Block::get_element_type(),
			'settings' => [ 'tag' => Html_Tag_Prop_Type::generate( 'button' ) ],
			'elements' => [],
		] );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<button', $html );
		$this->assertStringContainsString( 'type="button"', $html );
		$this->assertSame( 1, substr_count( $html, '<button' ), 'A button inside a button renders as span.' );
		$this->assertStringContainsString( '<span', $html );
	}

	public function test_render__action_link_button_keeps_its_content_as_before() {
		// Arrange.
		$instance = new Div_Block( [
			'id' => 'action',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'tag' => Html_Tag_Prop_Type::generate( 'button' ),
				'link' => [
					'href' => 'https://example.com',
					'tag' => 'button',
				],
			],
		] );
		$instance->add_child( $this->make_widget( 'text', Atomic_Paragraph::get_element_type() ) );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<button', $html );
		$this->assertStringNotContainsString( 'type="button"', $html );
		$this->assertStringContainsString( '<p', $html );
	}

	public function test_render__layout_container_children_keep_their_tags() {
		// Arrange.
		$instance = new Grid( [
			'id' => 'layout',
			'elType' => Grid::get_element_type(),
			'settings' => [ 'tag' => Html_Tag_Prop_Type::generate( 'section' ) ],
		] );
		$instance->add_child( $this->make_widget( 'text', Atomic_Paragraph::get_element_type() ) );

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertStringStartsWith( '<section', $html );
		$this->assertStringContainsString( '<p', $html );
	}

	public function containers_data_provider(): array {
		return [
			'flexbox' => [ Flexbox::class ],
			'div block' => [ Div_Block::class ],
			'grid' => [ Grid::class ],
		];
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
