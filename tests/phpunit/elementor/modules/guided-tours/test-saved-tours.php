<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\GuidedTours;

use Elementor\Modules\GuidedTours\Module;
use Elementor\Modules\GuidedTours\Progress_Manager;
use Elementor\Modules\GuidedTours\Saved_Tours;
use Elementor\Modules\GuidedTours\Tours_Repository;
use ElementorEditorTesting\Elementor_Test_AJAX;
use ElementorEditorTesting\Traits\Auth_Helpers;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Saved_Tours extends Elementor_Test_AJAX {
	use Auth_Helpers;

	public function setUp(): void {
		parent::setUp();

		remove_all_actions( 'admin_init' );
		remove_all_actions( 'wp_ajax_' . Module::SAVE_AJAX_ACTION );
		remove_all_actions( 'wp_ajax_' . Module::DELETE_AJAX_ACTION );
		delete_user_meta( get_current_user_id(), Saved_Tours::USER_META_KEY );
	}

	public function tearDown(): void {
		delete_user_meta( get_current_user_id(), Saved_Tours::USER_META_KEY );

		parent::tearDown();
	}

	public function test_save__normalizes_and_stores_a_generated_tour(): void {
		// Arrange
		$this->act_as_admin();
		$saved_tours = new Saved_Tours();

		// Act
		$saved = $saved_tours->save( [
			'id' => 'Generated-12 3',
			'title' => '<b>Collection</b> loop',
			'intro' => 'Hi <script>alert(1)</script>',
			'steps' => [
				[ 'target' => 'panel:Loop#0', 'title' => 'Insert', 'text' => 'Adds <i>it</i>.', 'side' => 'left', 'clickBeforeNext' => true ],
				[ 'target' => '', 'title' => 'Broken', 'text' => 'No target.' ],
				[ 'target' => 'structure:Div Block#0', 'title' => 'Menu', 'text' => 'Opens.', 'rightClickBeforeNext' => true ],
				[ 'target' => 'Publish', 'title' => 'Publish', 'text' => 'Done.', 'side' => 'middle' ],
			],
		] );

		// Assert
		$this->assertSame( 'generated-123', $saved['id'] );
		$this->assertSame( 'Collection loop', $saved['title'] );
		$this->assertSame( 'Hi', $saved['intro'] );
		$this->assertSame( [
			[ 'target' => 'panel:Loop#0', 'title' => 'Insert', 'text' => 'Adds it.', 'clickBeforeNext' => true, 'rightClickBeforeNext' => false, 'side' => 'left' ],
			[ 'target' => 'structure:Div Block#0', 'title' => 'Menu', 'text' => 'Opens.', 'clickBeforeNext' => false, 'rightClickBeforeNext' => true ],
			[ 'target' => 'Publish', 'title' => 'Publish', 'text' => 'Done.', 'clickBeforeNext' => false, 'rightClickBeforeNext' => false ],
		], $saved['steps'] );
		$this->assertSame( [ $saved ], $saved_tours->all() );
	}

	public function test_save__rejects_tours_without_steps_or_title_and_keeps_newest_first(): void {
		// Arrange
		$this->act_as_admin();
		$saved_tours = new Saved_Tours();
		$step = [ 'target' => 'Publish', 'title' => 'Publish', 'text' => 'Done.' ];

		// Act
		$rejected = $saved_tours->save( [ 'id' => 'a', 'title' => 'No steps', 'steps' => [] ] );
		$untitled = $saved_tours->save( [ 'id' => 'b', 'steps' => [ $step ] ] );
		$saved_tours->save( [ 'id' => 'first', 'title' => 'First', 'steps' => [ $step ] ] );
		$saved_tours->save( [ 'id' => 'second', 'title' => 'Second', 'steps' => [ $step ] ] );
		$saved_tours->save( [ 'id' => 'first', 'title' => 'First again', 'steps' => [ $step ] ] );

		// Assert
		$this->assertSame( [], $rejected );
		$this->assertSame( [], $untitled );
		$this->assertSame( [ 'first', 'second' ], array_column( $saved_tours->all(), 'id' ) );
		$this->assertSame( 'First again', $saved_tours->all()[0]['title'] );
	}

	public function test_save_tour_ajax__stores_the_tour_for_an_admin(): void {
		// Arrange
		$this->act_as_admin();
		new Module( new Tours_Repository(), new Progress_Manager(), new Saved_Tours() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tour'] = wp_json_encode( [
			'id' => 'generated-1',
			'title' => 'Loop',
			'steps' => [ [ 'target' => 'panel:Loop#0', 'title' => 'Insert', 'text' => 'Adds.' ] ],
		] );

		// Act
		$response = $this->_handleAjaxAndDecode( Module::SAVE_AJAX_ACTION );

		// Assert
		$this->assertTrue( $response['success'] );
		$this->assertSame( 'generated-1', $response['data']['tour']['id'] );
		$this->assertSame( 'generated-1', ( new Saved_Tours() )->all()[0]['id'] );
	}

	public function test_save_tour_ajax__rejects_user_without_capability(): void {
		// Arrange
		$this->act_as_editor();
		new Module( new Tours_Repository(), new Progress_Manager(), new Saved_Tours() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tour'] = wp_json_encode( [ 'id' => 'generated-1', 'title' => 'Loop', 'steps' => [ [ 'target' => 'x', 'title' => 'y', 'text' => 'z' ] ] ] );

		// Act
		$response = $this->_handleAjaxAndDecode( Module::SAVE_AJAX_ACTION );

		// Assert
		$this->assertFalse( $response['success'] );
		$this->assertSame( [], ( new Saved_Tours() )->all() );
	}

	public function test_delete_tour_ajax__removes_a_saved_tour(): void {
		// Arrange
		$this->act_as_admin();
		$saved_tours = new Saved_Tours();
		$saved_tours->save( [ 'id' => 'generated-1', 'title' => 'Loop', 'steps' => [ [ 'target' => 'x', 'title' => 'y', 'text' => 'z' ] ] ] );
		new Module( new Tours_Repository(), new Progress_Manager(), $saved_tours );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tourId'] = 'generated-1';

		// Act
		$response = $this->_handleAjaxAndDecode( Module::DELETE_AJAX_ACTION );

		// Assert
		$this->assertTrue( $response['success'] );
		$this->assertSame( [], $saved_tours->all() );
	}

	public function test_delete_tour_ajax__rejects_unknown_tour(): void {
		// Arrange
		$this->act_as_admin();
		new Module( new Tours_Repository(), new Progress_Manager(), new Saved_Tours() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tourId'] = 'unknown';

		// Act
		$response = $this->_handleAjaxAndDecode( Module::DELETE_AJAX_ACTION );

		// Assert
		$this->assertFalse( $response['success'] );
	}
}
