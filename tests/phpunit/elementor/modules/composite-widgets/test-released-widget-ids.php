<?php

namespace Elementor\Testing\Modules\CompositeWidgets;

use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Copies bind to a Core widget by its ids (D152): a released part, preset option or setting that disappears or
 * changes type breaks every copy on every site. Additions are fine. A breaking change ships under a new widget id
 * (ED-26823); the lockfile is edited only for widgets that haven't been released yet.
 */
class Test_Released_Widget_Ids extends Elementor_Test_Base {
	const LOCKFILE = __DIR__ . '/fixtures/released-widget-ids.json';
	const BREAKING_CHANGE_HINT = 'Released Core widget ids are permanent (D152): restore what changed, or ship the change under a new widget id. Edit fixtures/released-widget-ids.json only for a widget that has not been released yet.';

	/**
	 * @dataProvider released_widgets_provider
	 */
	public function test_released_widget__is_still_registered_in_core( string $widget_id ) {
		// Act.
		$definition = $this->find_core_definition( $widget_id );

		// Assert.
		$this->assertNotNull( $definition, "{$widget_id} was removed from Module::CORE_DEFINITIONS. " . self::BREAKING_CHANGE_HINT );
	}

	/**
	 * @dataProvider released_widgets_provider
	 */
	public function test_released_parts__keep_their_element_type( string $widget_id, array $locked ) {
		// Arrange.
		$definition = $this->find_core_definition( $widget_id ) ?? [ 'template' => [] ];

		// Act.
		$parts = Template_Parts::describe( $definition['template'] );
		$changed = array_keys( array_filter(
			$locked['parts'],
			fn ( array $description, string $part ) => ( $parts[ $part ] ?? null ) !== $description,
			ARRAY_FILTER_USE_BOTH
		) );

		// Assert.
		$this->assertSame( [], $changed, "{$widget_id} parts were removed or changed type. " . self::BREAKING_CHANGE_HINT );
	}

	/**
	 * @dataProvider released_widgets_provider
	 */
	public function test_released_preset_options__still_exist( string $widget_id, array $locked ) {
		// Arrange.
		$definition = $this->find_core_definition( $widget_id ) ?? [];

		// Act.
		$options = $this->get_preset_option_ids( $definition );
		$missing = [];

		foreach ( $locked['presets'] as $preset => $option_ids ) {
			foreach ( array_diff( $option_ids, $options[ $preset ] ?? [] ) as $option_id ) {
				$missing[] = "{$preset}.{$option_id}";
			}
		}

		// Assert.
		$this->assertSame( [], $missing, "{$widget_id} preset options were removed. " . self::BREAKING_CHANGE_HINT );
	}

	/**
	 * @dataProvider released_widgets_provider
	 */
	public function test_released_settings__still_accept_their_prop_type( string $widget_id, array $locked ) {
		// Arrange.
		$definition = $this->find_core_definition( $widget_id ) ?? [];

		// Act.
		$schema = $definition[ Widget_Definition::SETTINGS_KEY ][ Widget_Definition::SETTINGS_SCHEMA_KEY ] ?? [];
		$broken = array_keys( array_filter(
			$locked['settings'],
			fn ( string $prop_type_key, string $key ) => ! isset( $schema[ $key ] ) || ! in_array( $prop_type_key, $this->get_accepted_prop_type_keys( $schema[ $key ] ), true ),
			ARRAY_FILTER_USE_BOTH
		) );

		// Assert.
		$this->assertSame( [], $broken, "{$widget_id} settings were removed or no longer accept their released prop type. " . self::BREAKING_CHANGE_HINT );
	}

	public function released_widgets_provider(): array {
		$lockfile = json_decode( file_get_contents( self::LOCKFILE ), true );
		$cases = [];

		foreach ( $lockfile as $widget_id => $locked ) {
			$cases[ $widget_id ] = [ $widget_id, $locked ];
		}

		return $cases;
	}

	private function find_core_definition( string $widget_id ): ?array {
		foreach ( Module::CORE_DEFINITIONS as $widget_class ) {
			if ( $widget_id === $widget_class::ID ) {
				return $widget_class::definition()->build();
			}
		}

		return null;
	}

	/**
	 * @return array<string, string[]>
	 */
	private function get_preset_option_ids( array $definition ): array {
		$options = [];

		foreach ( Style_Sections::get_presets( $definition ) as $preset ) {
			$options[ $preset['id'] ] = array_column( $preset['options'], 'id' );
		}

		return $options;
	}

	/**
	 * Settings schemas get dynamic tags as a union, so the released type is one of the union's types.
	 *
	 * @return string[]
	 */
	private function get_accepted_prop_type_keys( Prop_Type $prop_type ): array {
		if ( $prop_type instanceof Union_Prop_Type ) {
			return array_keys( $prop_type->get_prop_types() );
		}

		return [ $prop_type::get_key() ];
	}
}
