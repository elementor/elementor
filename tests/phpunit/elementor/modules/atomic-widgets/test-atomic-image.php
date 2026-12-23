<?php

use Elementor\Modules\AtomicWidgets\Controls\Section;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Image\Atomic_Image;
use Elementor\Plugin;
use Elementor\User;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Atomic_Image extends Elementor_Test_Base {
	public function test__io_promotion_notice_is_included_for_admin_by_default(): void {
		// Arrange.
		$this->act_as_admin_or_network_admin();

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$promotion = $image_control->get_props()['promotion'] ?? null;
		$this->assertIsArray( $promotion );
		$this->assertSame( 'image_optimizer_hint', $promotion['dismissible'] );
		$this->assertSame( 'Optimize', $promotion['label'] );
		$this->assertSame( 'Optimize your images', $promotion['title'] );
		$this->assertSame( 'Improve site performance by optimizing your images with Image Optimizer.', $promotion['content'] );

		$button_url = $promotion['buttonUrl'];
		$this->assertStringNotContainsString( '&amp;', $button_url );
		$this->assertStringContainsString( '&', $button_url );
	}

	public function test__io_promotion_notice_is_hidden_when_already_dismissed(): void {
		// Arrange.
		$this->act_as_admin();
		update_user_meta( get_current_user_id(), User::DISMISSED_EDITOR_NOTICES_KEY, [ 'image_optimizer_hint' ] );

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$this->assertArrayNotHasKey( 'promotion', $image_control->get_props() );
	}

	public function test__io_promotion_notice_is_hidden_without_install_plugins_capability(): void {
		// Arrange.
		$this->act_as_subscriber();

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$this->assertArrayNotHasKey( 'promotion', $image_control->get_props() );
	}

	public function test__io_promotion_notice_is_hidden_when_plugin_is_active(): void {
		// Arrange.
		$this->act_as_admin();
		$force_image_optimization_active = static function () {
			return [ 'image-optimization/image-optimization.php' ];
		};
		add_filter( 'pre_option_active_plugins', $force_image_optimization_active );

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$this->assertArrayNotHasKey( 'promotion', $image_control->get_props() );

		// Cleanup.
		remove_filter( 'pre_option_active_plugins', $force_image_optimization_active );
	}

	public function test__io_promotion_notice_shows_one_install_copy_when_one_subscription_and_not_installed(): void {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		update_option( 'elementor_one_access_token', 'test-token' );

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$promotion = $image_control->get_props()['promotion'] ?? null;
		$this->assertIsArray( $promotion );
		$this->assertSame( 'Install now', $promotion['buttonText'] );
		$this->assertSame( 'Improve site performance by optimizing your images with Image Optimizer.', $promotion['content'] );
		$this->assertStringContainsString( 'plg_campaign=io-plg-atoms-one-install', $promotion['buttonUrl'] );

		// Cleanup.
		delete_option( 'elementor_one_access_token' );
	}

	public function test__io_promotion_notice_shows_one_activate_copy_when_one_subscription_and_installed(): void {
		// Arrange.
		$this->act_as_admin_or_network_admin();
		update_option( 'elementor_one_access_token', 'test-token' );
		wp_cache_set( 'plugins', [ '' => [ 'image-optimization/image-optimization.php' => [ 'Name' => 'Image Optimization' ] ] ], 'plugins' );

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		$image_control = $this->find_image_control( $widget_instance );

		// Assert.
		$this->assertNotNull( $image_control );
		$promotion = $image_control->get_props()['promotion'] ?? null;
		$this->assertIsArray( $promotion );
		$this->assertSame( 'Activate now', $promotion['buttonText'] );
		$this->assertSame( 'Improve site performance by optimizing your images with Image Optimizer.', $promotion['content'] );
		$this->assertStringContainsString( 'plg_campaign=io-plg-atoms-one-activate', $promotion['buttonUrl'] );

		// Cleanup.
		delete_option( 'elementor_one_access_token' );
		wp_cache_delete( 'plugins', 'plugins' );
	}

	public function test__render_image_does_not_emit_attachment_id_or_disallowed_attributes(): void {
		// Arrange.
		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [
				'image' => [
					'id' => 123,
					'src' => 'https://example.com/image.jpg',
					'width' => 800,
					'height' => 600,
					'srcset' => 'https://example.com/image-300x225.jpg 300w',
					'sizes' => '(max-width: 800px) 100vw, 800px',
					'alt' => 'Sample alt',
					'custom_meta' => 'should-not-render',
				],
			],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		ob_start();
		$widget_instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringNotContainsString( ' id="', $rendered_output );
		$this->assertStringNotContainsString( 'custom_meta', $rendered_output );
		$this->assertStringContainsString( 'src="https://example.com/image.jpg"', $rendered_output );
		$this->assertStringContainsString( 'width="800"', $rendered_output );
		$this->assertStringContainsString( 'height="600"', $rendered_output );
		$this->assertStringContainsString( 'srcset="https://example.com/image-300x225.jpg 300w"', $rendered_output );
		$this->assertStringContainsString( 'sizes="(max-width: 800px) 100vw, 800px"', $rendered_output );
		$this->assertStringContainsString( 'alt="Sample alt"', $rendered_output );
	}

	public function test__render_image_with_cssid_emits_only_cssid_not_attachment_id(): void {
		// Arrange.
		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [
				'_cssid' => 'hero-logo',
				'image' => [
					'id' => 123,
					'src' => 'https://example.com/image.jpg',
				],
			],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		ob_start();
		$widget_instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( 'id="hero-logo"', $rendered_output );
		$this->assertStringNotContainsString( 'id="123"', $rendered_output );
		$this->assertSame( 1, substr_count( $rendered_output, ' id="' ) );
	}

	public function test__render_image_with_an_attachment_emits_srcset_and_sizes(): void {
		// Arrange.
		$attachment_id = $this->factory()->attachment->create_upload_object( __DIR__ . '/../../../resources/mock-image.png' );

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [
				'image' => [
					'$$type' => 'image',
					'value' => [
						'src' => [
							'$$type' => 'image-src',
							'value' => [
								'id' => $attachment_id,
								'url' => null,
							],
						],
						'size' => [
							'$$type' => 'string',
							'value' => 'full',
						],
					],
				],
			],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		ob_start();
		$widget_instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$srcset = wp_get_attachment_image_srcset( $attachment_id, 'full' );
		$this->assertNotEmpty( $srcset, 'The test image needs more than one size for a srcset.' );
		$this->assertStringContainsString( ' srcset="' . esc_attr( $srcset ) . '"', $rendered_output );
		$this->assertStringContainsString( ' sizes="' . esc_attr( wp_get_attachment_image_sizes( $attachment_id, 'full' ) ) . '"', $rendered_output );

		// Cleanup.
		wp_delete_attachment( $attachment_id, true );
	}

	public function test__render_image_without_a_srcset_emits_no_srcset_or_sizes_attributes(): void {
		// Arrange.
		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [
				'image' => [
					'id' => 123,
					'src' => 'https://example.com/image.jpg',
					'width' => 800,
					'height' => 600,
					'srcset' => false,
					'sizes' => false,
					'alt' => '',
				],
			],
			'widgetType' => Atomic_Image::get_element_type(),
		] );

		// Act.
		ob_start();
		$widget_instance->render_content();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( 'width="800"', $rendered_output );
		$this->assertStringNotContainsString( 'srcset=', $rendered_output );
		$this->assertStringNotContainsString( 'sizes=', $rendered_output );
	}

	private function find_image_control( $widget_instance ) {
		foreach ( $widget_instance->get_atomic_controls() as $control ) {
			if ( ! ( $control instanceof Section ) || 'content' !== $control->get_id() ) {
				continue;
			}

			foreach ( $control->get_items() as $item ) {
				if ( method_exists( $item, 'get_bind' ) && 'image' === $item->get_bind() ) {
					return $item;
				}
			}
		}

		return null;
	}
}
