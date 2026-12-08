<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\GuidedTours;

use Elementor\Modules\GuidedTours\Module;
use Elementor\Modules\GuidedTours\Progress_Manager;
use Elementor\Modules\GuidedTours\Tours_Repository;
use ElementorEditorTesting\Elementor_Test_AJAX;
use ElementorEditorTesting\Traits\Auth_Helpers;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Restart_Tour extends Elementor_Test_AJAX {
	use Auth_Helpers;

	const TOUR_ID = 'admin-navigation';

	public function setUp(): void {
		parent::setUp();

		remove_all_actions( 'admin_init' );
		remove_all_actions( 'wp_ajax_' . Module::RESTART_AJAX_ACTION );
		delete_user_meta( get_current_user_id(), Progress_Manager::USER_META_KEY );
	}

	public function tearDown(): void {
		delete_user_meta( get_current_user_id(), Progress_Manager::USER_META_KEY );

		parent::tearDown();
	}

	public function test_restart_tour__resets_progress_and_returns_first_step_url(): void {
		// Arrange
		$this->act_as_admin();
		new Module( new Restart_Tours_Repository_Stub( $this->get_tour() ), new Progress_Manager() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tourId'] = self::TOUR_ID;

		// Act
		$response = $this->_handleAjaxAndDecode( Module::RESTART_AJAX_ACTION );

		// Assert
		$this->assertTrue( $response['success'] );
		$this->assertSame( admin_url( 'admin.php?page=elementor-home' ), $response['data']['url'] );
		$this->assertSame( 'home', ( new Progress_Manager() )->get_progress( self::TOUR_ID, 1 )['step_id'] );
	}

	public function test_restart_tour__rejects_request_without_nonce(): void {
		// Arrange
		$this->act_as_admin();
		new Module( new Restart_Tours_Repository_Stub( $this->get_tour() ), new Progress_Manager() );
		$_POST['tourId'] = self::TOUR_ID;

		// Act
		$response = $this->_handleAjaxAndDecode( Module::RESTART_AJAX_ACTION );

		// Assert
		$this->assertNull( $response );
		$this->assertSame( [], ( new Progress_Manager() )->get_progress( self::TOUR_ID, 1 ) );
	}

	public function test_restart_tour__rejects_user_without_capability(): void {
		// Arrange
		$this->act_as_editor();
		new Module( new Restart_Tours_Repository_Stub( $this->get_tour() ), new Progress_Manager() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tourId'] = self::TOUR_ID;

		// Act
		$response = $this->_handleAjaxAndDecode( Module::RESTART_AJAX_ACTION );

		// Assert
		$this->assertFalse( $response['success'] );
		$this->assertSame( [], ( new Progress_Manager() )->get_progress( self::TOUR_ID, 1 ) );
	}

	public function test_restart_tour__rejects_unknown_tour(): void {
		// Arrange
		$this->act_as_admin();
		new Module( new Restart_Tours_Repository_Stub( $this->get_tour() ), new Progress_Manager() );
		$_POST['nonce'] = wp_create_nonce( Module::NONCE_ACTION );
		$_POST['tourId'] = 'unknown-tour';

		// Act
		$response = $this->_handleAjaxAndDecode( Module::RESTART_AJAX_ACTION );

		// Assert
		$this->assertFalse( $response['success'] );
		$this->assertSame( [], ( new Progress_Manager() )->get_progress( 'unknown-tour', 1 ) );
	}

	private function get_tour(): array {
		return [
			'id' => self::TOUR_ID,
			'version' => 1,
			'is_active' => true,
			'screens' => [ 'toplevel_page_elementor-home' ],
			'roles' => [ 'administrator' ],
			'steps' => [
				[
					'id' => 'home',
					'screen' => 'toplevel_page_elementor-home',
					'selector' => '#toplevel_page_elementor-home',
					'title' => 'Home',
					'description' => 'Start here.',
					'side' => 'right',
					'url' => 'admin.php?page=elementor-home',
				],
			],
		];
	}
}

class Restart_Tours_Repository_Stub extends Tours_Repository {
	private array $tour;

	public function __construct( array $tour ) {
		$this->tour = $tour;
	}

	public function get_tour_by_id( string $tour_id, array $roles ): array {
		return $this->tour['id'] === $tour_id ? $this->tour : [];
	}
}
