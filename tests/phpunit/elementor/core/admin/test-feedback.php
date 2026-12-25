<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Admin;

use Elementor\Core\Admin\Feedback;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Feedback extends Elementor_Test_Base {

	private $request_sent_with;

	/**
	 * Call the deactivation feedback AJAX endpoint and return its JSON response.
	 * `wp_send_json` ends with `wp_die`, which the handler above turns into an exception.
	 */
	private function call_deactivate_feedback( $reason_key, $reason_text = '' ) {
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

		$_POST['reason_key'] = $reason_key;
		$_POST[ "reason_{$reason_key}" ] = $reason_text;
		$_POST['_wpnonce'] = wp_create_nonce( '_elementor_deactivate_feedback_nonce' );
		$_REQUEST['_wpnonce'] = $_POST['_wpnonce'];

		$this->request_sent_with = null;

		add_filter( 'pre_http_request', function ( $preempt, $parsed_args ) {
			$this->request_sent_with = $parsed_args['body'];

			return [
				'response' => [ 'code' => 200 ],
				'body' => '',
			];
		}, 10, 2 );

		$throw_die_handler = function () {
			return function () {
				throw new \WPDieException();
			};
		};

		add_filter( 'wp_doing_ajax', '__return_true' );
		add_filter( 'wp_die_ajax_handler', $throw_die_handler );

		ob_start();

		try {
			( new Feedback() )->ajax_elementor_deactivate_feedback();
		} catch ( \WPDieException $e ) {
			// wp_send_json ends with wp_die, which the handler above turns into an exception.
		} finally {
			$output = ob_get_clean();

			remove_filter( 'wp_doing_ajax', '__return_true' );
			remove_filter( 'wp_die_ajax_handler', $throw_die_handler );
			remove_all_filters( 'pre_http_request' );
			unset( $_POST['reason_key'], $_POST[ "reason_{$reason_key}" ], $_POST['_wpnonce'], $_REQUEST['_wpnonce'] );
		}

		return json_decode( $output, true );
	}

	public function test_ajax_elementor_deactivate_feedback__skips_remote_call_without_reason() {
		// Act.
		$response = $this->call_deactivate_feedback( '' );

		// Assert.
		$this->assertTrue( $response['success'] );
		$this->assertNull( $this->request_sent_with );
	}

	public function test_ajax_elementor_deactivate_feedback__skips_remote_call_for_unknown_reason() {
		// Act.
		$response = $this->call_deactivate_feedback( 'not_a_dialog_reason' );

		// Assert.
		$this->assertTrue( $response['success'] );
		$this->assertNull( $this->request_sent_with );
	}

	public function test_ajax_elementor_deactivate_feedback__sends_feedback_for_dialog_reason() {
		// Act.
		$response = $this->call_deactivate_feedback( 'found_a_better_plugin', 'Another builder' );

		// Assert.
		$this->assertTrue( $response['success'] );
		$this->assertNotNull( $this->request_sent_with );
		$this->assertSame( 'found_a_better_plugin', $this->request_sent_with['feedback_key'] );
		$this->assertSame( 'Another builder', $this->request_sent_with['feedback'] );
	}

	public function test_ajax_elementor_deactivate_feedback__rejects_invalid_nonce() {
		// Arrange.
		$this->act_as_admin();
		$this->request_sent_with = null;

		add_filter( 'pre_http_request', function ( $preempt ) {
			$this->request_sent_with = $preempt;

			return $preempt;
		} );

		$throw_die_handler = function () {
			return function () {
				throw new \WPDieException();
			};
		};

		add_filter( 'wp_doing_ajax', '__return_true' );
		add_filter( 'wp_die_ajax_handler', $throw_die_handler );

		$_POST['reason_key'] = 'no_longer_needed';
		$_POST['_wpnonce'] = 'invalid-nonce';
		$_REQUEST['_wpnonce'] = $_POST['_wpnonce'];

		ob_start();

		try {
			( new Feedback() )->ajax_elementor_deactivate_feedback();
		} catch ( \WPDieException $e ) {
			// wp_send_json ends with wp_die, which the handler above turns into an exception.
		} finally {
			$output = ob_get_clean();

			remove_filter( 'wp_doing_ajax', '__return_true' );
			remove_filter( 'wp_die_ajax_handler', $throw_die_handler );
			remove_all_filters( 'pre_http_request' );
			unset( $_POST['reason_key'], $_POST['_wpnonce'], $_REQUEST['_wpnonce'] );
		}

		$response = json_decode( $output, true );

		// Assert.
		$this->assertFalse( $response['success'] );
		$this->assertNull( $this->request_sent_with );
	}
}
