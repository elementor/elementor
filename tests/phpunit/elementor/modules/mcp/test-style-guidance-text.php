<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Modules\Mcp\Abilities\Ability_Definition;
use Elementor\Modules\Mcp\Abilities\Manage_Classes_Ability;
use Elementor\Modules\Mcp\Abilities\Manage_Default_Styles_Ability;
use Elementor\Modules\Mcp\Abilities\Manage_Variable_Ability;
use Elementor\Modules\Mcp\Abilities\Utils\Prompt_Loader;
use Elementor\Modules\Variables\Services\Variables_Service;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Locks the style guidance the agent reads: the design-system rules on each tool,
 * and the accessibility, breakpoint and image `alt` lines in the build-composition prompt.
 *
 * @group Elementor\Modules\Mcp
 */
class Test_Style_Guidance_Text extends TestCase {

	private function definition_of( object $ability ): Ability_Definition {
		$method = new \ReflectionMethod( $ability, 'get_definition' );
		$method->setAccessible( true );

		return $method->invoke( $ability );
	}

	private function label_schema( Ability_Definition $definition ): array {
		return $definition->input_schema['properties']['operations']['items']['properties']['label'];
	}

	public function test_manage_classes__states_when_to_use_a_class_and_what_an_edit_affects() {
		// Act.
		$definition = $this->definition_of( new Manage_Classes_Ability() );

		// Assert.
		$this->assertStringContainsString( 'styles shared by 2+ elements', $definition->description );
		$this->assertStringContainsString( 'restyles every element that uses it, site-wide', $definition->description );
		$this->assertStringContainsString( 'tell the user, or add a variant', $definition->description );
	}

	public function test_manage_classes__label_carries_the_naming_convention_and_length_limit() {
		// Act.
		$label = $this->label_schema( $this->definition_of( new Manage_Classes_Ability() ) );

		// Assert.
		$this->assertSame( 50, $label['maxLength'] );
		$this->assertStringContainsString( '`{component}-{part}`', $label['description'] );
		$this->assertStringContainsString( '`{component}--{variant}`', $label['description'] );
		$this->assertStringContainsString( '`u-{name}`', $label['description'] );
	}

	public function test_manage_variable__states_type_rules_and_what_an_update_affects() {
		// Act.
		$definition = $this->definition_of( new Manage_Variable_Ability( $this->createMock( Variables_Service::class ) ) );

		// Assert.
		$this->assertStringContainsString( 'not for a value used once', $definition->description );
		$this->assertStringContainsString( 'global-custom-size-variable', $definition->description );
		$this->assertStringContainsString( 'restyles every page that uses it', $definition->description );
	}

	public function test_manage_variable__label_carries_the_name_list_and_length_limit() {
		// Act.
		$label = $this->label_schema( $this->definition_of( new Manage_Variable_Ability( $this->createMock( Variables_Service::class ) ) ) );

		// Assert.
		$this->assertSame( 50, $label['maxLength'] );
		$this->assertStringContainsString( 'only the ones the build needs', $label['description'] );
		$this->assertStringContainsString( '`color-primary`', $label['description'] );
		$this->assertStringContainsString( '`spacing-xs`', $label['description'] );
	}

	public function test_manage_default_styles__warns_that_changes_restyle_the_whole_site() {
		// Act.
		$definition = $this->definition_of( new Manage_Default_Styles_Ability() );

		// Assert.
		$this->assertStringContainsString( 'site\'s base typography and links', $definition->description );
		$this->assertStringContainsString( 'restyle every page on the site', $definition->description );
	}

	public function test_build_composition_prompt__keeps_accessibility_breakpoint_and_alt_guidance() {
		// Act.
		$prompt = Prompt_Loader::load( 'build-composition' );

		// Assert.
		$this->assertStringContainsString( '# ACCESSIBILITY', $prompt );
		$this->assertStringContainsString( 'Hover styles also apply on keyboard focus', $prompt );
		$this->assertStringContainsString( 'Breakpoints are desktop-first', $prompt );
		$this->assertStringContainsString( '"src": { "url": "https://example.com/photo.jpg", "alt":', $prompt );
		$this->assertStringContainsString( 'Don\'t send `alt` with `id`', $prompt );
	}

	public function test_build_composition_prompt__no_longer_points_at_removed_resources() {
		// Act.
		$prompt = Prompt_Loader::load( 'build-composition' );

		// Assert.
		$this->assertStringNotContainsString( 'elementor://style/best-practices', $prompt );
		$this->assertStringNotContainsString( 'manage-global-variable-guide', $prompt );
	}
}
