<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Stored_Code_Effect_Interactions;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Stored_Code_Effect_Interactions_Edit_Mode extends Elementor_Test_Base {

	public function tearDown(): void {
		Plugin::$instance->editor->set_edit_mode( false );

		parent::tearDown();
	}

	public function test_collect__returns_empty_for_an_empty_document_in_edit_mode_without_saving_it() {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->editor->set_edit_mode( true );

		$post = $this->factory()->create_and_get_custom_post( [ 'type' => 'post' ] );
		$document = Plugin::$instance->documents->get( $post->ID );

		// Act.
		$result = Stored_Code_Effect_Interactions::collect( $document );

		// Assert.
		$this->assertSame( [], $result );
		$this->assertEmpty( get_post_meta( $post->ID, '_elementor_data', true ) );
	}
}
