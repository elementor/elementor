<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Utils;

use Elementor\Core\Base\Document;
use Elementor\Modules\Components\Documents\Component as Component_Document;
use Elementor\Modules\Components\Module as Components_Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Nesting_Save_Guard extends Elementor_Test_Base {

	public function test_save__removes_link_inside_a_linked_container_and_keeps_the_element() {
		// Arrange
		$document = $this->create_document();

		// Act
		$saved = $document->save( [ 'elements' => [
			$this->node( 'a1', 'e-flexbox', $this->link(), [ $this->node( 'b1', 'e-button', $this->link() ) ] ),
		] ] );

		// Assert
		$this->assertTrue( $saved );
		$stored = $this->stored( $document );
		$this->assertSame( 'b1', $stored[0]['elements'][0]['id'] );
		$this->assertArrayNotHasKey( 'link', $stored[0]['elements'][0]['settings'] ?? [] );
		$this->assertArrayHasKey( 'link', $stored[0]['settings'] );
	}

	public function test_save__removes_a_menu_inside_a_link_and_keeps_its_siblings() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'a1', 'e-flexbox', $this->link(), [
				$this->node( 'm1', 'e-menu' ),
				$this->node( 'b1', 'e-heading' ),
			] ),
		] ] );

		// Assert
		$children = $this->stored( $document )[0]['elements'];
		$this->assertCount( 1, $children );
		$this->assertSame( 'b1', $children[0]['id'] );
	}

	public function test_save__removes_a_menu_inside_another_menu() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'outer', 'e-menu', [], [
				$this->node( 'items', 'e-menu-items', [], [
					$this->node( 'entry', 'e-menu-entry', [], [
						$this->node( 'item', 'e-menu-item', [], [
							$this->node( 'inner', 'e-menu' ),
							$this->node( 'keep', 'e-heading' ),
						] ),
					] ),
				] ),
			] ),
		] ] );

		// Assert
		$item = $this->stored( $document )[0]['elements'][0]['elements'][0]['elements'][0];
		$this->assertCount( 1, $item['elements'] );
		$this->assertSame( 'keep', $item['elements'][0]['id'] );
	}

	public function test_save__removes_link_inside_a_linked_menu_item() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'menu', 'e-menu', [], [
				$this->node( 'items', 'e-menu-items', [], [
					$this->node( 'entry', 'e-menu-entry', [], [
						$this->node( 'item', 'e-menu-item', $this->link(), [
							$this->node( 'button', 'e-button', $this->link() ),
						] ),
					] ),
				] ),
			] ),
		] ] );

		// Assert
		$item = $this->stored( $document )[0]['elements'][0]['elements'][0]['elements'][0];
		$this->assertArrayHasKey( 'link', $item['settings'] );
		$this->assertArrayNotHasKey( 'link', $item['elements'][0]['settings'] ?? [] );
	}

	public function test_save__allows_links_inside_an_unlinked_container() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'a1', 'e-flexbox', [], [ $this->node( 'b1', 'e-button', $this->link() ) ] ),
		] ] );

		// Assert
		$this->assertArrayHasKey( 'link', $this->stored( $document )[0]['elements'][0]['settings'] );
	}

	public function test_save__leaves_violations_that_already_exist_untouched() {
		// Arrange
		$document = $this->create_document();
		$elements = [ $this->node( 'a1', 'e-flexbox', $this->link(), [ $this->node( 'b1', 'e-button', $this->link() ) ] ) ];
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, $elements );

		// Act
		$document->save( [ 'elements' => $elements ] );

		// Assert
		$this->assertArrayHasKey( 'link', $this->stored( $document )[0]['elements'][0]['settings'] );
	}

	public function test_editor_save_response__reports_what_was_filtered_out() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'a1', 'e-flexbox', $this->link(), [ $this->node( 'b1', 'e-button', $this->link() ) ] ),
		] ] );
		$response = apply_filters( 'elementor/documents/ajax_save/return_data', [ 'status' => 'publish' ], $document );

		// Assert
		$this->assertSame( 'link_removed', $response['nesting_omitted'][0]['action'] );
		$this->assertSame( 'b1', $response['nesting_omitted'][0]['element_id'] );
		$this->assertArrayNotHasKey( 'path', $response['nesting_omitted'][0] );
	}

	public function test_editor_save_response__is_untouched_when_nothing_was_filtered_out() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->save( [ 'elements' => [
			$this->node( 'a1', 'e-flexbox', [], [ $this->node( 'b1', 'e-button', $this->link() ) ] ),
		] ] );
		$response = apply_filters( 'elementor/documents/ajax_save/return_data', [ 'status' => 'publish' ], $document );

		// Assert
		$this->assertArrayNotHasKey( 'nesting_omitted', $response );
	}

	public function test_import__removes_link_inside_a_linked_container() {
		// Arrange
		$document = $this->create_document();

		// Act
		$document->import( [
			'content' => [
				$this->node( 'a1', 'e-flexbox', $this->link(), [ $this->node( 'b1', 'e-button', $this->link() ) ] ),
			],
			'settings' => [],
			'import_settings' => [ 'thumbnail' => '' ],
		] );

		// Assert
		$stored = $this->stored( $document );
		$this->assertCount( 1, $stored[0]['elements'] );
		$this->assertArrayNotHasKey( 'link', $stored[0]['elements'][0]['settings'] ?? [] );
	}

	public function test_save__strips_outer_link_when_wrapping_component_with_menu() {
		// Arrange
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state( Components_Module::EXPERIMENT_NAME, 'active' );
		new Components_Module();

		$component_doc = Plugin::$instance->documents->create(
			Component_Document::get_type(),
			[
				'post_title' => 'Menu Component',
				'post_status' => 'publish',
			]
		);
		$component_doc->save( [
			'elements' => [
				$this->node( 'c-div', 'e-div-block', [], [
					$this->node( 'c-menu', 'e-menu' ),
				] ),
			],
		] );

		$document = $this->create_document();

		// Act
		$saved = $document->save( [
			'elements' => [
				$this->node( 'outer', 'e-div-block', $this->link(), [
					[
						'id' => 'inst-1',
						'elType' => 'widget',
						'widgetType' => 'e-component',
						'settings' => [
							'component_instance' => [
								'$$type' => 'component-instance',
								'value' => [
									'component_id' => [
										'$$type' => 'number',
										'value' => $component_doc->get_main_id(),
									],
								],
							],
						],
						'elements' => [],
					],
				] ),
			],
		] );

		// Assert
		$this->assertTrue( $saved );
		$stored = $this->stored( $document );
		$this->assertArrayNotHasKey( 'link', $stored[0]['settings'] ?? [] );
		$this->assertCount( 1, $stored[0]['elements'] );
		$this->assertSame( 'inst-1', $stored[0]['elements'][0]['id'] );
	}

	private function create_document() {
		$this->act_as_admin();

		$post = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'publish' ] );

		return Plugin::$instance->documents->get( $post->ID );
	}

	private function stored( $document ): array {
		return Plugin::$instance->documents->get( $document->get_main_id(), false )->get_elements_data();
	}

	private function node( string $id, string $type, array $settings = [], array $children = [] ): array {
		$is_widget = in_array( $type, [ 'e-button', 'e-heading' ], true );

		$node = [
			'id' => $id,
			'elType' => $is_widget ? 'widget' : $type,
			'settings' => $settings,
			'elements' => $children,
		];

		if ( $is_widget ) {
			$node['widgetType'] = $type;
		}

		return $node;
	}

	private function link(): array {
		return [
			'link' => [
				'$$type' => 'link',
				'value' => [
					'destination' => [ '$$type' => 'url', 'value' => 'https://example.com' ],
				],
			],
		];
	}
}
