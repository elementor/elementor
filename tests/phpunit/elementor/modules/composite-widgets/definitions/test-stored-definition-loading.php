<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Style_Preset_Rules;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widgets-registry-factory.php';

class Test_Stored_Definition_Loading extends Elementor_Test_Base {
	const SITE_ID = Composite_Widgets_Registry_Factory::SITE_WIDGET_ID;
	const CODE_ID = Composite_Widgets_Registry_Factory::CODE_WIDGET_ID;
	const UNKNOWN_KEY = 'added_by_a_newer_version';
	const UNKNOWN_NAME = 'added-by-a-newer-version';
	const INCORRECT_USAGE = Widgets_Definitions_Registry::class . '::register';
	const RELEASED_DEFINITIONS = __DIR__ . '/../fixtures/stored-definitions/*/*.json';
	const BROKEN_RELEASE_HINT = 'A saved widget from a released version no longer registers, so its copies would disappear from live pages. Add a migration for stored definitions instead of editing the fixture.';

	public function test_site_definition__registers_without_the_keys_this_version_doesnt_know() {
		// Act.
		$registry = $this->register_site_definition( $this->with_unknown_keys( self::SITE_ID ) );

		// Assert.
		$registered = $registry->get( self::SITE_ID );
		$this->assertNotNull( $registered );
		$this->assertArrayNotHasKey( self::UNKNOWN_KEY, $registered );
		$this->assertArrayNotHasKey( self::UNKNOWN_KEY, $registered['general'][0] );
		$this->assertArrayNotHasKey( self::UNKNOWN_KEY, $registered['general'][0]['fields'][0] );
		$this->assertNull( $registry->get_site_rejection_reason( self::SITE_ID ) );
	}

	/**
	 * @dataProvider over_limit_provider
	 */
	public function test_site_definition__registers_over_the_preset_limits( int $preset_count, int $option_count ) {
		// Act.
		$registry = $this->register_site_definition( $this->with_presets( self::SITE_ID, $preset_count, $option_count ) );

		// Assert.
		$fields = $registry->get( self::SITE_ID )['style']['sections'][0][ Style_Sections::FIELDS_KEY ];
		$this->assertCount( $preset_count, $fields );
		$this->assertCount( $option_count, $fields[0]['options'] );
	}

	public function over_limit_provider(): array {
		return [
			'too many presets' => [ Style_Preset_Rules::MAX_PRESETS + 1, 1 ],
			'too many options in a preset' => [ 1, Style_Preset_Rules::MAX_OPTIONS_PER_PRESET + 1 ],
		];
	}

	/**
	 * @dataProvider newer_style_provider
	 */
	public function test_site_definition__drops_only_the_styles_this_version_cant_use( callable $save_by_a_newer_version ) {
		// Arrange.
		$definition = Composite_Widgets_Registry_Factory::definition( self::SITE_ID );
		$defaults = &$definition['style']['defaults']['root']['variants'];
		$option = &$definition['style']['sections'][0][ Style_Sections::FIELDS_KEY ][0]['options'][0]['styles']['title']['variants'];
		$defaults = $save_by_a_newer_version( $defaults[0] );
		$option = $save_by_a_newer_version( $option[0] );

		// Act.
		$registry = $this->register_site_definition( $definition );

		// Assert.
		$healthy = $this->register_site_definition( Composite_Widgets_Registry_Factory::definition( self::SITE_ID ) );
		$this->assertSame( $healthy->get( self::SITE_ID )['style'], $registry->get( self::SITE_ID )['style'] );
	}

	public function newer_style_provider(): array {
		return [
			'unknown style prop' => [ fn ( array $variant ) => [ $this->with_prop( $variant, self::UNKNOWN_NAME, [
				'$$type' => 'color',
				'value' => '#000000',
			] ) ] ],
			'unsupported value' => [ fn ( array $variant ) => [ $this->with_prop( $variant, 'width', [
				'$$type' => self::UNKNOWN_NAME,
				'value' => 1,
			] ) ] ],
			'unknown state' => [ fn ( array $variant ) => [ $this->with_meta( $variant, 'state', self::UNKNOWN_NAME ), $variant ] ],
			'unknown breakpoint' => [ fn ( array $variant ) => [ $this->with_meta( $variant, 'breakpoint', self::UNKNOWN_NAME ), $variant ] ],
		];
	}

	public function test_site_definition__drops_quick_edits_of_unknown_style_props() {
		// Arrange.
		$definition = Composite_Widgets_Registry_Factory::definition( self::SITE_ID );
		$quick_edit = [
			'label' => 'Added later',
			'style_prop' => self::UNKNOWN_NAME,
			'targets' => [ 'root' ],
		];
		$definition['style']['sections'][0][ Style_Sections::FIELDS_KEY ][] = $quick_edit;
		array_unshift( $definition['style']['sections'], [
			'section' => 'Added later',
			Style_Sections::FIELDS_KEY => [ $quick_edit ],
		] );

		// Act.
		$registry = $this->register_site_definition( $definition );

		// Assert.
		$healthy = $this->register_site_definition( Composite_Widgets_Registry_Factory::definition( self::SITE_ID ) );
		$this->assertSame( $healthy->get( self::SITE_ID )['style'], $registry->get( self::SITE_ID )['style'] );
	}

	public function test_site_definition__drops_unknown_editor_settings() {
		// Arrange.
		$definition = array_merge( Composite_Widgets_Registry_Factory::repeater_definition(), [ 'id' => self::SITE_ID ] );
		$item = $definition['template']['elements'][0]['elements'][0];
		$editor_settings = [
			'title' => 'Item',
			self::UNKNOWN_KEY => true,
		];
		$definition['template']['elements'][0]['editor_settings'] = $editor_settings;
		$definition['general'][0]['prototype'] = $item + [ 'editor_settings' => $editor_settings ];

		// Act.
		$registry = $this->register_site_definition( $definition );

		// Assert.
		$registered = $registry->get( self::SITE_ID );
		$this->assertSame( [ 'title' => 'Item' ], $registered['template']['elements'][0]['editor_settings'] );
		$this->assertSame( [ 'title' => 'Item' ], $registered['general'][0]['prototype']['editor_settings'] );
	}

	public function test_site_definition__is_rejected_when_a_style_is_malformed() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$definition = Composite_Widgets_Registry_Factory::definition( self::SITE_ID );
		$definition['style']['defaults']['root'] = 'not a style';

		// Act.
		$registry = $this->register_site_definition( $definition );

		// Assert.
		$this->assertNull( $registry->get( self::SITE_ID ) );
		$this->assertSame(
			'style.defaults.root: ' . Definition_Error_Codes::TEMPLATE_STYLE_INVALID,
			$registry->get_site_rejection_reason( self::SITE_ID )
		);
	}

	public function test_site_definition__is_rejected_with_a_reason_when_it_is_really_broken() {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$definition = $this->with_unknown_keys( self::SITE_ID );
		$definition['general'][0]['fields'][0]['target']['part'] = 'missing';

		// Act.
		$registry = $this->register_site_definition( $definition );

		// Assert.
		$this->assertNull( $registry->get( self::SITE_ID ) );
		$this->assertSame(
			'general.0.fields.0.target.part: ' . Definition_Error_Codes::TARGET_PART_NOT_FOUND,
			$registry->get_site_rejection_reason( self::SITE_ID )
		);
	}

	/**
	 * @dataProvider strict_code_definition_provider
	 */
	public function test_code_definition__stays_strict( string $error_code, array $definition ) {
		// Arrange.
		$this->setExpectedIncorrectUsage( self::INCORRECT_USAGE );
		$registry = $this->make_registry();

		// Act.
		$registered = $registry->register( $definition );

		// Assert.
		$this->assertFalse( $registered, $error_code );
		$this->assertNull( $registry->get_site_rejection_reason( self::CODE_ID ) );
	}

	public function strict_code_definition_provider(): array {
		return [
			'unknown keys' => [ Definition_Error_Codes::DEFINITION_KEY_UNKNOWN, $this->with_unknown_keys( self::CODE_ID ) ],
			'over the preset limit' => [ Definition_Error_Codes::PRESETS_LIMIT_EXCEEDED, $this->with_presets( self::CODE_ID, Style_Preset_Rules::MAX_PRESETS + 1, 1 ) ],
			'unknown style prop' => [ Definition_Error_Codes::TEMPLATE_STYLE_INVALID, $this->with_unknown_style_prop( self::CODE_ID ) ],
		];
	}

	public function test_released_stored_definitions__still_register() {
		$files = glob( self::RELEASED_DEFINITIONS );

		$this->assertNotEmpty( $files );

		foreach ( $files as $file ) {
			// Arrange.
			$definition = json_decode( file_get_contents( $file ), true );

			// Act.
			$registry = $this->register_site_definition( $definition );

			// Assert.
			$this->assertNotNull( $registry->get( $definition['id'] ), basename( $file ) . ': ' . self::BROKEN_RELEASE_HINT );
		}
	}

	private function register_site_definition( array $definition ): Widgets_Definitions_Registry {
		return $this->make_registry(
			fn ( Site_Definitions_Registrar $registrar ) => $registrar->register( $definition )
		);
	}

	private function make_registry( ?callable $register_site_definitions = null ): Widgets_Definitions_Registry {
		return new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			$register_site_definitions
		);
	}

	/**
	 * A top-level unknown key stops the validator before it reaches the nested ones, so both depths matter.
	 */
	private function with_unknown_keys( string $id ): array {
		$definition = Composite_Widgets_Registry_Factory::definition( $id );
		$definition[ self::UNKNOWN_KEY ] = true;
		$definition['general'][0][ self::UNKNOWN_KEY ] = true;
		$definition['general'][0]['fields'][0][ self::UNKNOWN_KEY ] = true;

		return $definition;
	}

	private function with_unknown_style_prop( string $id ): array {
		$definition = Composite_Widgets_Registry_Factory::definition( $id );
		$variant = &$definition['style']['defaults']['root']['variants'][0];
		$variant = $this->with_prop( $variant, self::UNKNOWN_NAME, [
			'$$type' => 'color',
			'value' => '#000000',
		] );

		return $definition;
	}

	private function with_prop( array $variant, string $style_prop, array $value ): array {
		$variant['props'][ $style_prop ] = $value;

		return $variant;
	}

	private function with_meta( array $variant, string $key, string $value ): array {
		$variant['meta'][ $key ] = $value;

		return $variant;
	}

	private function with_presets( string $id, int $preset_count, int $option_count ): array {
		$definition = Composite_Widgets_Registry_Factory::definition( $id );
		$options = array_map( fn ( int $index ) => [
			'id' => "option_{$index}",
			'label' => "Option {$index}",
			'styles' => [],
		], range( 1, $option_count ) );

		$definition['style']['sections'][0][ Style_Sections::FIELDS_KEY ] = array_map( fn ( int $index ) => [
			'id' => "preset_{$index}",
			'label' => "Preset {$index}",
			'default' => $options[0]['id'],
			'options' => $options,
		], range( 1, $preset_count ) );

		return $definition;
	}
}
