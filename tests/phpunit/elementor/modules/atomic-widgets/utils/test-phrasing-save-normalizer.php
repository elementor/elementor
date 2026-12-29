<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Utils;

use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Utils\Phrasing_Save_Normalizer;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Phrasing_Save_Normalizer extends Elementor_Test_Base {

	public function test_normalize__saves_the_parts_of_a_heading_container_as_span() {
		// Arrange.
		$elements = [
			$this->container( 'headline', 'e-flexbox', Html_Tag_Prop_Type::generate( 'h2' ), [
				$this->widget( 'before', 'e-paragraph' ),
				$this->container( 'words', 'e-div-block', null, [
					$this->widget( 'word', 'e-heading', String_Prop_Type::generate( 'h3' ) ),
					$this->widget( 'image', 'e-image' ),
				] ),
			] ),
		];

		// Act.
		$result = ( new Phrasing_Save_Normalizer() )->normalize( $elements );

		// Assert.
		$headline = $result[0];
		$this->assertSame( Html_Tag_Prop_Type::generate( 'h2' ), $headline['settings']['tag'] );
		$this->assertSame( String_Prop_Type::generate( 'span' ), $headline['elements'][0]['settings']['tag'] );
		$this->assertSame( Html_Tag_Prop_Type::generate( 'span' ), $headline['elements'][1]['settings']['tag'] );
		$this->assertSame( String_Prop_Type::generate( 'span' ), $headline['elements'][1]['elements'][0]['settings']['tag'] );
		$this->assertArrayNotHasKey( 'tag', $headline['elements'][1]['elements'][1]['settings'] );
	}

	public function test_normalize__keeps_a_button_inside_a_paragraph_but_not_inside_a_button() {
		// Arrange.
		$elements = [
			$this->container( 'sentence', 'e-flexbox', Html_Tag_Prop_Type::generate( 'p' ), [
				$this->container( 'cta', 'e-div-block', Html_Tag_Prop_Type::generate( 'button' ), [
					$this->container( 'inner', 'e-div-block', Html_Tag_Prop_Type::generate( 'button' ) ),
				] ),
			] ),
		];

		// Act.
		$result = ( new Phrasing_Save_Normalizer() )->normalize( $elements );

		// Assert.
		$cta = $result[0]['elements'][0];
		$this->assertSame( Html_Tag_Prop_Type::generate( 'button' ), $cta['settings']['tag'] );
		$this->assertSame( Html_Tag_Prop_Type::generate( 'span' ), $cta['elements'][0]['settings']['tag'] );
	}

	public function test_normalize__leaves_layout_containers_alone() {
		// Arrange.
		$elements = [
			$this->container( 'section', 'e-flexbox', Html_Tag_Prop_Type::generate( 'section' ), [
				$this->widget( 'title', 'e-heading', String_Prop_Type::generate( 'h2' ) ),
				$this->container( 'box', 'e-div-block' ),
			] ),
		];

		// Act.
		$result = ( new Phrasing_Save_Normalizer() )->normalize( $elements );

		// Assert.
		$this->assertSame( $elements, $result );
	}

	public function test_normalize__leaves_the_children_of_a_linked_container_alone() {
		// Arrange.
		$action = $this->container( 'action', 'e-flexbox', Html_Tag_Prop_Type::generate( 'button' ), [
			$this->widget( 'title', 'e-heading', String_Prop_Type::generate( 'h2' ) ),
			$this->container( 'box', 'e-div-block' ),
		] );
		$action['settings']['link'] = [
			'$$type' => 'link',
			'value' => [
				'destination' => [
					'$$type' => 'query',
					'value' => [ 'group' => [ '$$type' => 'string', 'value' => 'action' ] ],
				],
			],
		];
		$elements = [ $action ];

		// Act.
		$result = ( new Phrasing_Save_Normalizer() )->normalize( $elements );

		// Assert.
		$this->assertSame( $elements, $result );
	}

	private function container( string $id, string $type, ?array $tag = null, array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => $type,
			'settings' => null === $tag ? [] : [ 'tag' => $tag ],
			'elements' => $children,
		];
	}

	private function widget( string $id, string $type, ?array $tag = null ): array {
		return [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => $type,
			'settings' => null === $tag ? [] : [ 'tag' => $tag ],
			'elements' => [],
		];
	}
}
