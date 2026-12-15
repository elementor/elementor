<?php

namespace Elementor\Testing\Modules\Mcp\Abilities\Build_Composition;

use Elementor\Modules\Mcp\Abilities\Utils\Composition_Compiler;
use ElementorEditorTesting\Elementor_Test_Base;
use ReflectionMethod;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Composition_Compiler_Surviving_Tree extends Elementor_Test_Base {
	const DOCUMENT_PARENT_ID = 'document';
	const APPEND_MODE = 'append';
	const REPLACE_CHILDREN_MODE = 'replace_children';

	private function tree(): array {
		return [
			[
				'id' => 'wrap',
				'elements' => [ [ 'id' => 'child', 'elements' => [] ] ],
			],
			[ 'id' => 'other', 'elements' => [] ],
		];
	}

	private function surviving_tree( string $parent_id, string $mode ): array {
		$method = new ReflectionMethod( Composition_Compiler::class, 'get_surviving_tree' );
		$method->setAccessible( true );

		return $method->invoke( Composition_Compiler::make(), $this->tree(), $parent_id, $mode );
	}

	public function test_get_surviving_tree__keeps_the_whole_tree_outside_replace_children_mode() {
		// Act.
		$result = $this->surviving_tree( 'wrap', self::APPEND_MODE );

		// Assert.
		$this->assertSame( $this->tree(), $result );
	}

	public function test_get_surviving_tree__drops_the_children_of_the_replaced_parent() {
		// Act.
		$result = $this->surviving_tree( 'wrap', self::REPLACE_CHILDREN_MODE );

		// Assert.
		$this->assertSame( [], $result[0]['elements'] );
		$this->assertSame( 'other', $result[1]['id'] );
	}

	public function test_get_surviving_tree__drops_everything_when_replacing_the_document_root() {
		// Act.
		$result = $this->surviving_tree( self::DOCUMENT_PARENT_ID, self::REPLACE_CHILDREN_MODE );

		// Assert.
		$this->assertSame( [], $result );
	}

	public function test_append_to_parent__places_new_elements_under_an_existing_parent() {
		// Arrange.
		$method = new ReflectionMethod( Composition_Compiler::class, 'append_to_parent' );
		$method->setAccessible( true );
		$new_elements = [ [ 'id' => 'fresh', 'elements' => [] ] ];

		// Act.
		$result = $method->invoke( Composition_Compiler::make(), $this->tree(), 'child', $new_elements );

		// Assert.
		$this->assertSame( $new_elements, $result[0]['elements'][0]['elements'] );
		$this->assertSame( [], $result[1]['elements'] );
	}
}
