<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Style_Sections extends TestCase {
	const GAP = [
		'label' => 'Gap',
		'style_prop' => 'gap',
		'targets' => [ 'root' ],
	];

	public function test_get_presets__lists_presets_across_sections_by_path_in_panel_order() {
		// Arrange.
		$look = $this->preset( 'look' );
		$size = $this->preset( 'size' );
		$definition = $this->definition( [
			[ 'section' => 'Button', 'fields' => [ $look, self::GAP ] ],
			[ 'section' => 'Icon', 'fields' => [ self::GAP, $size ] ],
		] );

		// Act.
		$presets = Style_Sections::get_presets( $definition );

		// Assert.
		$this->assertSame( [
			'style.sections.0.fields.0' => $look,
			'style.sections.1.fields.1' => $size,
		], $presets );
	}

	public function test_get_quick_edits__lists_quick_edits_across_sections_by_path() {
		// Arrange.
		$definition = $this->definition( [
			[ 'section' => 'Button', 'fields' => [ $this->preset( 'look' ), self::GAP ] ],
			[ 'section' => 'Icon', 'fields' => [ self::GAP ] ],
		] );

		// Act.
		$quick_edits = Style_Sections::get_quick_edits( $definition );

		// Assert.
		$this->assertSame( [ 'style.sections.0.fields.1', 'style.sections.1.fields.0' ], array_keys( $quick_edits ) );
	}

	public function test_get_presets__skips_malformed_sections_and_fields() {
		// Arrange.
		$definition = $this->definition( [
			'not-a-section',
			[ 'section' => 'No fields' ],
			[ 'section' => 'Card', 'fields' => [ 'not-a-field', array_merge( $this->preset( 'both' ), self::GAP ), $this->preset( 'tone' ) ] ],
		] );

		// Act.
		$presets = Style_Sections::get_presets( $definition );

		// Assert.
		$this->assertSame( [ 'style.sections.2.fields.2' ], array_keys( $presets ) );
	}

	public function test_get_sections__returns_nothing_without_a_sections_list() {
		// Act & Assert.
		$this->assertSame( [], Style_Sections::get_sections( [] ) );
		$this->assertSame( [], Style_Sections::get_sections( $this->definition( 'not-a-list' ) ) );
	}

	public function test_map_presets__replaces_each_preset_in_place_and_keeps_quick_edits() {
		// Arrange.
		$sections = [
			[ 'section' => 'Button', 'fields' => [ self::GAP, $this->preset( 'look' ) ] ],
		];

		// Act.
		Style_Sections::map_presets( $sections, fn ( array $preset, string $path ) => array_merge( $preset, [ 'path' => $path ] ) );

		// Assert.
		$this->assertSame( self::GAP, $sections[0]['fields'][0] );
		$this->assertSame( 'style.sections.0.fields.1', $sections[0]['fields'][1]['path'] );
	}

	private function definition( $sections ): array {
		return [ 'style' => [ 'sections' => $sections ] ];
	}

	private function preset( string $id ): array {
		return [
			'id' => $id,
			'label' => ucfirst( $id ),
			'default' => 'a',
			'options' => [ [ 'id' => 'a', 'label' => 'A', 'styles' => [] ] ],
		];
	}
}
