<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Widgets;

use Elementor\Modules\AtomicWidgets\Styles\Styles_Renderer;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\Widgets\Cta\Cta;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Cta extends Elementor_Test_Base {
	const CLASS_PREFIX = 'e-w-elementor_core_cta';

	public function test_registry__registers_the_cta_with_its_sections_and_presets() {
		// Act.
		$definition = $this->get_registered_definition();

		// Assert.
		$this->assertSame( 'Call to action', $definition['title'] );
		$this->assertSame(
			[ 'Content', null, 'Image', 'Buttons', 'Below the buttons' ],
			array_map( fn ( array $section ) => $section['section'] ?? null, $definition['general'] )
		);
		$this->assertSame( [ 'Layout', 'Look', 'Text', 'Buttons' ], array_column( $definition['style']['sections'], 'section' ) );
		$this->assertSame( [ 'layout', 'size', 'buttons' ], array_keys( $this->get_presets( $definition ) ) );
	}

	public function test_definition__the_icon_list_repeats_up_to_six_items() {
		// Act.
		$repeater = $this->get_registered_definition()['general'][1];

		// Assert.
		$this->assertSame( 'items', $repeater['repeater'] );
		$this->assertSame( [ 'list', 'item', 0, 6 ], [ $repeater['container'], $repeater['item'], $repeater['min'], $repeater['max'] ] );
		$this->assertSame( [ 'Icon', 'Text' ], array_column( $repeater['item_fields'], 'label' ) );
	}

	public function test_create__a_new_copy_starts_without_its_slot_or_an_interaction() {
		// Arrange.
		$definition = $this->get_registered_definition();

		// Act.
		$instance = $this->create_instance();
		$instance_parts = $this->collect_parts( $instance );

		// Assert.
		$this->assertContains( 'extra', $this->collect_parts( $definition['template'] ) );
		$this->assertNotContains( 'extra', $instance_parts );
		$this->assertContains( 'note', $instance_parts );
		$this->assertEmpty( $instance['interactions']['items'] ?? [] );
	}

	public function test_definition__has_no_custom_css() {
		// Act.
		$style = wp_json_encode( $this->get_registered_definition()['style'] );

		// Assert.
		$this->assertStringNotContainsString( 'custom_css', $style );
	}

	public function test_render__a_new_copy_is_a_section_with_a_heading_a_list_and_two_links() {
		// Arrange.
		$instance = $this->create_instance();

		// Act.
		$html = $this->render( $instance );

		// Assert.
		$this->assertMatchesRegularExpression( '/<section[^>]*' . self::CLASS_PREFIX . '__root/', $html );
		$this->assertMatchesRegularExpression( '/<h2[^>]*>\s*Ready to start your next project\?/', $html );
		$this->assertSame( 3, substr_count( $html, self::CLASS_PREFIX . '__item_text' ) );
		$this->assertSame( 2, substr_count( $html, '<a ' ) );
		$this->assertStringContainsString( 'Get started', $html );
		$this->assertStringContainsString( 'Ask a question', $html );
		$this->assertStringNotContainsString( '--layout--', $html );
	}

	/**
	 * Custom attributes are printed only with Pro, so Core renders the list without its roles.
	 */
	public function test_template__the_list_and_its_items_carry_list_roles() {
		// Arrange.
		$roles = [];

		// Act.
		Template_Parts::walk( $this->get_registered_definition()['template'], function ( array &$element, string $part ) use ( &$roles ) {
			$attribute = $element['settings']['attributes']['value'][0]['value'] ?? null;

			if ( $attribute ) {
				$roles[] = "{$part}:{$attribute['key']['value']}={$attribute['value']['value']}";
			}
		} );

		// Assert.
		$this->assertSame( [ 'list:role=list', 'item:role=listitem', 'item:role=listitem', 'item:role=listitem' ], $roles );
	}

	public function test_styles__the_text_parts_follow_the_banner_color() {
		// Arrange.
		$defaults = $this->get_registered_definition()['style']['defaults'];

		// Act & Assert.
		foreach ( [ 'label', 'title', 'text', 'item_text', 'note', 'icon', 'second_button', 'extra' ] as $part ) {
			$this->assertStringContainsString( 'color:inherit', $this->render_style( $part, $defaults[ $part ] ), $part );
		}
	}

	public function test_styles__the_buttons_transition_every_property() {
		// Arrange.
		$defaults = $this->get_registered_definition()['style']['defaults'];

		// Act & Assert.
		foreach ( [ 'button', 'second_button' ] as $part ) {
			$this->assertStringContainsString( 'transition:all 200ms;', $this->render_style( $part, $defaults[ $part ] ), $part );
		}
	}

	/**
	 * Two presets that set the same prop on a part fight: the later one wins, whatever the first chose.
	 */
	public function test_presets__no_two_presets_set_the_same_prop_on_a_part() {
		// Arrange.
		$owners = [];
		$shared = [];

		// Act.
		foreach ( $this->get_presets( $this->get_registered_definition() ) as $preset_id => $preset ) {
			foreach ( $preset['options'] as $option ) {
				foreach ( $option['styles'] ?? [] as $part => $style ) {
					foreach ( $style['variants'] as $variant ) {
						foreach ( array_keys( $variant['props'] ) as $prop ) {
							$owner = $owners[ "{$part}.{$prop}" ] ??= $preset_id;

							if ( $owner !== $preset_id ) {
								$shared[] = "{$part}.{$prop}";
							}
						}
					}
				}
			}
		}

		// Assert.
		$this->assertSame( [], array_values( array_unique( $shared ) ) );
	}

	/**
	 * A fluid value shows in the panel as a formula, so the sizes change per breakpoint instead.
	 */
	public function test_styles__use_plain_sizes_without_fluid_formulas() {
		// Act.
		$style = wp_json_encode( $this->get_registered_definition()['style'] );

		// Assert.
		foreach ( [ 'clamp(', 'min(', 'max(', 'calc(', 'vw', 'svh' ] as $formula ) {
			$this->assertStringNotContainsString( $formula, $style, $formula );
		}
	}

	/**
	 * A default set at a narrower breakpoint wins there over an option's wider value, so the option repeats it.
	 */
	public function test_presets__an_option_sets_its_props_at_every_narrower_breakpoint_the_defaults_use() {
		// Arrange.
		$order = [ 'desktop', 'tablet', 'mobile' ];
		$definition = $this->get_registered_definition();
		$default_breakpoints = $this->get_breakpoints_by_prop( $definition['style']['defaults'] );
		$missing = [];

		// Act.
		foreach ( $this->get_presets( $definition ) as $preset_id => $preset ) {
			foreach ( $preset['options'] as $option ) {
				foreach ( $this->get_breakpoints_by_prop( $option['styles'] ?? [] ) as $key => $breakpoints ) {
					$widest = min( array_map( fn ( string $breakpoint ) => array_search( $breakpoint, $order, true ), $breakpoints ) );

					foreach ( $default_breakpoints[ $key ] ?? [] as $breakpoint ) {
						if ( array_search( $breakpoint, $order, true ) > $widest && ! in_array( $breakpoint, $breakpoints, true ) ) {
							$missing[] = "{$preset_id}.{$option['id']}: {$key} at {$breakpoint}";
						}
					}
				}
			}
		}

		// Assert.
		$this->assertSame( [], $missing );
	}

	public function test_render__each_layout_option_puts_its_class_on_the_parts_it_styles() {
		// Arrange.
		$instance = $this->create_instance();
		$instance['widget']['values']['presets']['layout'] = 'image_background';

		// Act.
		$html = $this->render( $instance );

		// Assert.
		foreach ( [ 'root', 'content', 'copy', 'media', 'image' ] as $part ) {
			$this->assertStringContainsString( self::CLASS_PREFIX . "__{$part}--layout--image_background", $html, $part );
		}
	}

	/**
	 * @return array<string, string[]> `part.prop` => the breakpoints it is set at, in its normal state.
	 */
	private function get_breakpoints_by_prop( array $part_styles ): array {
		$breakpoints = [];

		foreach ( $part_styles as $part => $style ) {
			foreach ( $style['variants'] as $variant ) {
				if ( null !== ( $variant['meta']['state'] ?? null ) ) {
					continue;
				}

				foreach ( array_keys( $variant['props'] ) as $prop ) {
					$breakpoints[ "{$part}.{$prop}" ][] = $variant['meta']['breakpoint'];
				}
			}
		}

		return $breakpoints;
	}

	private function get_presets( array $definition ): array {
		$fields = array_merge( ...array_column( $definition['style']['sections'], 'fields' ) );

		return array_column( array_filter( $fields, fn ( array $field ) => isset( $field['id'] ) ), null, 'id' );
	}

	private function get_registered_definition(): array {
		$definition = Module::get_active_registry()->get( Cta::ID );

		$this->assertNotNull( $definition, 'The CTA definition is invalid, so the registry dropped it.' );

		return $definition;
	}

	private function create_instance(): array {
		return ( new Widget_Instance_Factory() )->create( $this->get_registered_definition() );
	}

	private function collect_parts( array $element ): array {
		$parts = [];

		Template_Parts::walk( $element, function ( array &$part_element, string $part ) use ( &$parts ) {
			$parts[] = $part;
		} );

		return $parts;
	}

	private function render_style( string $part, array $style ): string {
		return Styles_Renderer::make( Plugin::$instance->breakpoints->get_breakpoints_config() )->render( [
			[
				'id' => $part,
				'type' => 'class',
				'variants' => $style['variants'],
			],
		] );
	}

	private function render( array $element_data ): string {
		$element = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		ob_start();
		$element->print_element();

		return ob_get_clean();
	}
}
