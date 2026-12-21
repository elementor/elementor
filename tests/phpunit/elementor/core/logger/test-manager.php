<?php

namespace Elementor\Tests\Phpunit\Elementor\Core\Logger;

use Elementor\Core\Common\Modules\Ajax\Module as Ajax;
use Elementor\Core\Logger\Items\JS;
use Elementor\Core\Logger\Log_Reporter;
use Elementor\Core\Logger\Loggers\Logger_Interface;
use Elementor\Core\Logger\Manager;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Manager extends Elementor_Test_Base {

	/**
	 * @var \Elementor\Core\Logger\Manager
	 */
	private $mock_manager;

	public function setUp(): void {
		parent::setUp();

		// Mock 'shutdown' method to avoid exit.
		$this->mock_manager = $this->getMockBuilder( Manager::class )
			->setMethods( [ 'shutdown' ] )
			->getMock();
	}

	public function tearDown(): void {
		delete_option( Logger_Interface::LOG_NAME );

		parent::tearDown();
	}

	/**
	 * @dataProvider rest_error_handler_data_providers_error_numbers
	 */
	public function test_rest_error_handler__error_in_elementor_path( $error_number, $should_exit ) {
		// Assert (Expect).
		$this->mock_manager->expects( $this->once() )
			->method( 'shutdown' )
			->with( [
				'type' => $error_number,
				'message' => 0,
				'file' => __FILE__,
				'line' => 0,
			], $should_exit );

		// Act.
		$this->mock_manager->rest_error_handler( $error_number, 0, __FILE__, 0 );
	}

	public function rest_error_handler_data_providers_error_numbers() {
		return [
			[ E_ERROR, true ],
			[ E_USER_ERROR, true ],
			[ E_CORE_ERROR, true ],
			[ E_NOTICE, false ],
			[ E_USER_NOTICE, false ],
			[ E_DEPRECATED, false ],
			[ E_USER_DEPRECATED, false ],
		];
	}

	public function test_rest_error_handler__error_in_non_elementor_path() {
		// Assert (Expect).
		$this->mock_manager->expects( $this->never() )
			->method( 'shutdown' );

		// Act.
		$this->mock_manager->rest_error_handler( E_ERROR, 0, 'elementor/experts/files/test', 0 );
	}

	public function test_js_log__strips_markup_from_custom_field_keys_and_values() {
		// Arrange
		$this->act_as( 'contributor' );
		$manager = Manager::instance();
		$manager->get_logger( 'db' )->clear();

		$data = [
			[
				'message' => 'Sample error',
				'url' => 'https://example.com/app.js',
				'line' => '12',
				'column' => '4',
				'timestamp' => 1700000000,
				'customFields' => [
					'category' => 'general',
					'<span>label</span>' => '<b>value</b>',
					'nested' => [
						'<em>inner</em>' => '<i>nested value</i>',
					],
				],
			],
		];

		// Act
		$response = $this->call_js_log( $manager, $data, wp_create_nonce( Ajax::NONCE_KEY ) );
		$entries = array_values( $manager->get_logger( 'db' )->get_log() );

		// Assert
		$this->assertTrue( $response['success'] );
		$this->assertCount( 1, $entries );
		$this->assertSame(
			[
				'category' => 'general',
				'label' => 'value',
				'nested' => [
					'inner' => 'nested value',
				],
			],
			$entries[0]->meta
		);
	}

	public function test_log_reporter__escapes_stored_log_entries_for_html_display() {
		// Arrange
		$manager = Manager::instance();
		$logger = $manager->get_logger( 'db' );
		$logger->clear();

		$item = new JS( [
			'type' => Logger_Interface::LEVEL_ERROR,
			'message' => "Notice with 'quotes'",
			'url' => 'https://example.com/app.js',
			'line' => '1',
			'column' => '1',
			'timestamp' => 1700000000,
			'meta' => [
				'<b>stored</b>' => 'plain',
			],
		] );
		$logger->log( $item );

		$reporter = new Log_Reporter();

		// Act
		$result = $reporter->get_log_entries();

		// Assert
		$this->assertStringContainsString( '<div class="elementor-log-entries">', $result['value'] );
		$this->assertStringContainsString( '&lt;b&gt;stored&lt;/b&gt;', $result['value'] );
		$this->assertStringNotContainsString( '<b>stored</b>', $result['value'] );
		$this->assertStringNotContainsString( '&amp;#039;', $result['value'] );
	}

	private function call_js_log( Manager $manager, array $data, string $nonce ): array {
		$_POST['data'] = $data;
		$_POST['_nonce'] = $nonce;
		$_REQUEST['_nonce'] = $nonce;

		$throw_die_handler = function () {
			return function () {
				throw new \WPDieException();
			};
		};

		add_filter( 'wp_doing_ajax', '__return_true' );
		add_filter( 'wp_die_ajax_handler', $throw_die_handler );

		ob_start();

		try {
			$manager->js_log();
		} catch ( \WPDieException $e ) {
			// wp_send_json ends with wp_die, which the handler above turns into an exception.
		} finally {
			$output = ob_get_clean();

			remove_filter( 'wp_doing_ajax', '__return_true' );
			remove_filter( 'wp_die_ajax_handler', $throw_die_handler );
			unset( $_POST['data'], $_POST['_nonce'], $_REQUEST['_nonce'] );
		}

		return json_decode( $output, true );
	}
}
