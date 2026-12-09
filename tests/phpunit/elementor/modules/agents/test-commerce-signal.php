<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Classes\Commerce_Signal;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Commerce_Signal extends Elementor_Test_Base {

	const PUBLISHED_PRODUCTS = 3;

	private function make_signal( array $state = [] ): Commerce_Signal {
		$state = array_merge( [
			'woocommerce' => true,
			'products' => self::PUBLISHED_PRODUCTS,
			'guest_checkout' => true,
			'agentic_checkout' => false,
			'ucp_feature' => false,
			'ucp_profile' => false,
			'feed_plugin' => null,
			'pages' => true,
			'add_to_cart' => true,
		], $state );

		return new class( $state ) extends Commerce_Signal {
			private array $state;

			public function __construct( array $state ) {
				$this->state = $state;
			}

			protected function is_woocommerce_active(): bool {
				return $this->state['woocommerce'];
			}

			protected function count_published_products(): int {
				return $this->state['products'];
			}

			protected function is_guest_checkout_enabled(): bool {
				return $this->state['guest_checkout'];
			}

			protected function is_agentic_checkout_enabled(): bool {
				return $this->state['agentic_checkout'];
			}

			protected function is_ucp_feature_enabled(): bool {
				return $this->state['ucp_feature'];
			}

			protected function has_ucp_profile(): bool {
				return $this->state['ucp_profile'];
			}

			protected function get_product_feed_plugin(): ?string {
				return $this->state['feed_plugin'];
			}

			protected function is_page_published( string $page ): bool {
				return $this->state['pages'];
			}

			protected function does_add_to_cart_resolve(): bool {
				return $this->state['add_to_cart'];
			}
		};
	}

	public function test_get__returns_null_when_woocommerce_is_not_active() {
		// Arrange
		$signal = $this->make_signal( [ 'woocommerce' => false ] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertNull( $result );
	}

	public function test_get__returns_null_when_there_are_no_published_products() {
		// Arrange
		$signal = $this->make_signal( [ 'products' => 0 ] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertNull( $result );
	}

	public function test_get__reports_every_signal_for_a_store() {
		// Arrange
		$signal = $this->make_signal( [
			'agentic_checkout' => true,
			'ucp_feature' => true,
			'ucp_profile' => true,
			'feed_plugin' => 'google-listings-and-ads',
		] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertSame( [
			'wooActive' => true,
			'publishedProducts' => self::PUBLISHED_PRODUCTS,
			'guestCheckout' => true,
			'agenticCheckout' => true,
			'ucp' => true,
			'feedPlugin' => true,
			'ucpFeature' => true,
			'ucpProfile' => true,
			'productFeedPlugin' => 'google-listings-and-ads',
			'checkoutReadiness' => [
				'cartPage' => true,
				'checkoutPage' => true,
				'addToCartResolves' => true,
			],
		], $result );
	}

	public function test_get__reports_agentic_checkout_when_off() {
		// Arrange
		$signal = $this->make_signal( [ 'agentic_checkout' => false ] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertFalse( $result['agenticCheckout'] );
	}

	public function test_get__reports_ucp_feature_independently_of_agentic_checkout() {
		// Arrange
		$signal = $this->make_signal( [
			'agentic_checkout' => false,
			'ucp_feature' => true,
		] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertFalse( $result['agenticCheckout'] );
		$this->assertTrue( $result['ucpFeature'] );
	}

	public function test_get__reports_the_worker_booleans_from_the_detailed_signals() {
		// Arrange
		$signal = $this->make_signal( [
			'ucp_feature' => false,
			'ucp_profile' => true,
			'feed_plugin' => null,
		] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertTrue( $result['ucp'] );
		$this->assertFalse( $result['feedPlugin'] );
	}

	public function test_get__reports_failed_checkout_readiness() {
		// Arrange
		$signal = $this->make_signal( [
			'pages' => false,
			'add_to_cart' => false,
			'guest_checkout' => false,
		] );

		// Act
		$result = $signal->get();

		// Assert
		$this->assertFalse( $result['guestCheckout'] );
		$this->assertFalse( $result['checkoutReadiness']['cartPage'] );
		$this->assertFalse( $result['checkoutReadiness']['checkoutPage'] );
		$this->assertFalse( $result['checkoutReadiness']['addToCartResolves'] );
	}

	private function probe_ucp( string $final_url, int $status = 200, string $body = '{"ucp":{}}' ): bool {
		add_filter( 'pre_http_request', function () use ( $final_url, $status, $body ) {
			$requests_response = new \WpOrg\Requests\Response();
			$requests_response->url = $final_url;

			return [
				'response' => [ 'code' => $status ],
				'headers' => [],
				'body' => $body,
				'http_response' => new \WP_HTTP_Requests_Response( $requests_response ),
			];
		} );

		$probe = new class() extends Commerce_Signal {
			public function probe(): bool {
				return $this->has_ucp_profile();
			}
		};

		return $probe->probe();
	}

	public function test_has_ucp_profile__true_for_a_profile_served_on_the_site_host() {
		// Act
		$result = $this->probe_ucp( home_url( Commerce_Signal::UCP_PATH ) );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_has_ucp_profile__false_when_redirected_to_another_host() {
		// Act
		$result = $this->probe_ucp( 'https://other.example/.well-known/ucp' );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_has_ucp_profile__false_for_a_non_profile_body() {
		// Act
		$result = $this->probe_ucp( home_url( Commerce_Signal::UCP_PATH ), 200, '{"other":true}' );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_get__is_null_on_a_site_without_woocommerce_using_the_real_detector() {
		// Arrange
		$signal = new Commerce_Signal();

		// Act
		$result = $signal->get();

		// Assert
		$this->assertNull( $result );
	}
}
