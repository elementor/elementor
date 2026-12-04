<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Classes\Commerce_Signal;
use Elementor\Modules\Agents\Classes\Scanner_Client;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Scanner_Client extends Elementor_Test_Base {

	const HTTP_OK = 200;

	private ?array $request_body = null;

	public function setUp(): void {
		parent::setUp();

		$this->request_body = null;

		add_filter( 'pre_http_request', function ( $preempt, $args, $url ) {
			if ( Scanner_Client::DEFAULT_API_URL !== $url ) {
				return $preempt;
			}

			$this->request_body = json_decode( $args['body'], true );

			return [
				'response' => [ 'code' => self::HTTP_OK ],
				'headers' => [],
				'body' => wp_json_encode( [ 'checks' => [] ] ),
			];
		}, 10, 3 );
	}

	private function make_signal( ?array $commerce ): Commerce_Signal {
		return new class( $commerce ) extends Commerce_Signal {
			private ?array $commerce;

			public function __construct( ?array $commerce ) {
				$this->commerce = $commerce;
			}

			public function get(): ?array {
				return $this->commerce;
			}
		};
	}

	public function test_scan__omits_the_commerce_block_for_a_non_store() {
		// Arrange
		$client = new Scanner_Client( $this->make_signal( null ) );

		// Act
		$client->scan();

		// Assert
		$this->assertSame( Scanner_Client::TEST_TYPE, $this->request_body['testType'] );
		$this->assertArrayNotHasKey( 'commerce', $this->request_body );
	}

	public function test_scan__sends_the_commerce_block_for_a_store() {
		// Arrange
		$commerce = [
			'guestCheckout' => true,
			'agenticCheckout' => false,
			'ucpFeature' => true,
			'ucpProfile' => false,
			'productFeedPlugin' => null,
			'checkoutReadiness' => [
				'cartPage' => true,
				'checkoutPage' => true,
				'addToCartResolves' => true,
			],
		];
		$client = new Scanner_Client( $this->make_signal( $commerce ) );

		// Act
		$client->scan();

		// Assert
		$this->assertSame( $commerce, $this->request_body['commerce'] );
	}
}
