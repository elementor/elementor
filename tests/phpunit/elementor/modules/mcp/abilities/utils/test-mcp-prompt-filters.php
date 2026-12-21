<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\Mcp\Abilities\Utils\Interactions_Field_Description;
use Elementor\Modules\Mcp\Abilities\Utils\Prompt_Loader;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Mcp_Prompt_Filters extends Elementor_Test_Base {

	public function tearDown(): void {
		remove_all_filters( Prompt_Loader::PROMPT_FILTER );
		remove_all_filters( Interactions_Field_Description::FILTER );

		parent::tearDown();
	}

	public function test_load__filter_receives_prompt_and_name_and_can_append() {
		// Arrange
		$received_name = null;
		add_filter( Prompt_Loader::PROMPT_FILTER, function ( $prompt, $name ) use ( &$received_name ) {
			$received_name = $name;

			return $prompt . "\n\nAPPENDED";
		}, 10, 2 );

		// Act
		$prompt = Prompt_Loader::load( 'build-composition' );

		// Assert
		$this->assertSame( 'build-composition', $received_name );
		$this->assertStringEndsWith( 'APPENDED', $prompt );
	}

	public function test_load__non_string_filter_result_keeps_the_original_prompt() {
		// Arrange
		$original = Prompt_Loader::load( 'build-composition' );
		add_filter( Prompt_Loader::PROMPT_FILTER, '__return_null' );

		// Act
		$prompt = Prompt_Loader::load( 'build-composition' );

		// Assert
		$this->assertSame( $original, $prompt );
	}

	public function test_field_description__filter_receives_ability_id() {
		// Arrange
		add_filter( Interactions_Field_Description::FILTER, fn( $description, $ability_id ) => $description . ' ' . $ability_id, 10, 2 );

		// Act
		$description = Interactions_Field_Description::filter( 'Base.', 'elementor/manage-elements' );

		// Assert
		$this->assertSame( 'Base. elementor/manage-elements', $description );
	}
}
