<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Text_Editor_Mapper;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Text_Editor_Mapper extends Elementor_Test_Base {
	/**
	 * @dataProvider split_blocks_provider
	 */
	public function test_split_blocks( string $html, array $expected ) {
		// Act.
		$blocks = Text_Editor_Mapper::split_blocks( $html );

		// Assert.
		$this->assertSame( $expected, array_map( fn( $block ) => [ $block['kind'], $block['tag'], $block['html'] ], $blocks ) );
	}

	public function split_blocks_provider(): array {
		return [
			'empty' => [ '', [] ],
			'blank' => [ "  \n\t", [] ],
			'plain text' => [ 'Just text', [ [ 'paragraph', 'p', 'Just text' ] ] ],
			'paragraphs' => [
				'<p>One</p><p>Two</p>',
				[
					[ 'paragraph', 'p', 'One' ],
					[ 'paragraph', 'p', 'Two' ],
				],
			],
			'heading and paragraph' => [
				'<h2>Title</h2><p>Body <strong>bold</strong></p>',
				[
					[ 'heading', 'h2', 'Title' ],
					[ 'paragraph', 'p', 'Body <strong>bold</strong>' ],
				],
			],
			'inline before a block' => [
				'Intro <em>text</em><p>Para</p>',
				[
					[ 'paragraph', 'p', 'Intro <em>text</em>' ],
					[ 'paragraph', 'p', 'Para' ],
				],
			],
			'list stays legacy' => [
				'<p>Items</p><ul><li>a</li><li>b</li></ul>',
				[
					[ 'paragraph', 'p', 'Items' ],
					[ 'legacy', 'ul', '<ul><li>a</li><li>b</li></ul>' ],
				],
			],
			'table stays legacy' => [
				'<table><tr><td>cell</td></tr></table>',
				[ [ 'legacy', 'table', '<table><tr><td>cell</td></tr></table>' ] ],
			],
			'empty paragraphs are dropped' => [
				'<p></p><p>&nbsp;</p><p>Kept</p>',
				[ [ 'paragraph', 'p', 'Kept' ] ],
			],
			'unicode' => [ '<p>שלום</p>', [ [ 'paragraph', 'p', 'שלום' ] ] ],
		];
	}
}
