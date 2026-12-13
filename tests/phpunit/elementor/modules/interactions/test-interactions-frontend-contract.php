<?php

use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Interactions_Frontend_Contract extends Elementor_Test_Base {
	use Interactions_Utils;

	protected function tearDown(): void {
		remove_all_actions( 'elementor/interactions/cache_processed' );
		remove_all_actions( 'elementor/interactions/document_collected' );
		\Elementor\Plugin::$instance->editor->set_edit_mode( false );

		parent::tearDown();
	}

	public function test_cache_processed__fires_with_post_id_and_rows() {
		$post_id = $this->factory()->create_and_get_default_post()->ID;
		$data = [
			'elements' => [
				[
					'id' => 'element-1',
					'elType' => 'e-flexbox',
					'interactions' => $this->create_interactions_list( [
						$this->create_interaction_item( 'id-1', [
							'trigger' => $this->create_trigger(),
							'animation' => $this->create_animation(),
						] ),
					] ),
				],
			],
		];

		$captured = null;

		add_action(
			'elementor/interactions/cache_processed',
			function ( $id, $rows ) use ( &$captured, $post_id ) {
				$captured = [ $id, $rows ];
			},
			10,
			2
		);

		( new Interactions_Postmeta() )->process_content( $post_id, $data );

		$this->assertNotNull( $captured );
		$this->assertSame( $post_id, $captured[0] );
		$this->assertArrayHasKey( 'element-1', $captured[1] );
	}

	public function test_document_collected__fires_with_post_id_and_cached_rows_when_non_empty() {
		$post_id = $this->factory()->create_and_get_default_post()->ID;
		$cached_rows = [
			'element-1' => [
				$this->create_interaction_item( 'id-1', [
					'trigger' => $this->create_trigger(),
					'animation' => $this->create_animation(),
				] ),
			],
		];

		update_post_meta( $post_id, Interactions_Postmeta::META_KEY, $cached_rows );

		\Elementor\Plugin::$instance->editor->set_edit_mode( false );

		$captured = null;

		add_action(
			'elementor/interactions/document_collected',
			function ( $id, $rows ) use ( &$captured ) {
				$captured = [ $id, $rows ];
			},
			10,
			2
		);

		( new Interactions_Frontend_Handler() )->collect_document_interactions(
			[
				[
					'id' => 'element-1',
					'elType' => 'e-flexbox',
				],
			],
			$post_id
		);

		$this->assertNotNull( $captured );
		$this->assertSame( $post_id, $captured[0] );
		$this->assertSame( $cached_rows, $captured[1] );
	}
}