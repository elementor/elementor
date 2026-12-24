<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Handlers;

use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Handlers\Advanced_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Registry_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handlers;
use Elementor\Modules\CompositeWidgets\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Handlers extends Elementor_Test_Base {
	const REGISTERED_IDS = [ 'elementor/core/icon-button', 'acme/widgets/badge' ];

	public function tearDown(): void {
		remove_all_actions( Module::REGISTER_HANDLERS_HOOK );

		parent::tearDown();
	}

	/**
	 * @dataProvider group_provider
	 */
	public function test_get_group__returns_the_first_two_segments( string $widget_id, string $expected ) {
		// Act.
		$group = Widget_Definition::get_group( $widget_id );

		// Assert.
		$this->assertSame( $expected, $group );
	}

	public function group_provider(): array {
		return [
			'a core widget' => [ 'elementor/core/icon-button', Widget_Definition::GROUP_CORE ],
			'a pro widget' => [ 'elementor/pro/countdown', Widget_Definition::GROUP_PRO ],
			'a site widget' => [ 'elementor/site/promo-card', Widget_Definition::GROUP_SITE ],
			'a third-party widget' => [ 'acme/widgets/badge', 'acme/widgets' ],
		];
	}

	/**
	 * @dataProvider default_handler_provider
	 */
	public function test_make_widget_handlers__dispatches_each_group_to_its_default_handler( string $widget_id, string $expected_class ) {
		// Act.
		$handler = $this->make_handlers()->for_id( $widget_id );

		// Assert.
		$this->assertInstanceOf( $expected_class, $handler );
	}

	public function default_handler_provider(): array {
		return [
			'core' => [ 'elementor/core/icon-button', Registry_Widget_Handler::class ],
			'pro' => [ 'elementor/pro/countdown', Advanced_Widget_Handler::class ],
			'site' => [ 'elementor/site/promo-card', Advanced_Widget_Handler::class ],
			'another vendor falls back to the registry' => [ 'acme/widgets/badge', Registry_Widget_Handler::class ],
		];
	}

	public function test_make_widget_handlers__lets_the_hook_replace_a_group_handler() {
		// Arrange.
		$replacement = $this->createMock( Widget_Handler::class );
		add_action( Module::REGISTER_HANDLERS_HOOK, fn ( Widget_Handlers $handlers ) => $handlers->register( Widget_Definition::GROUP_SITE, $replacement ) );

		// Act.
		$handlers = $this->make_handlers();

		// Assert.
		$this->assertSame( $replacement, $handlers->for_id( 'elementor/site/promo-card' ) );
		$this->assertInstanceOf( Advanced_Widget_Handler::class, $handlers->for_id( 'elementor/pro/countdown' ) );
	}

	/**
	 * @dataProvider registry_render_provider
	 */
	public function test_registry_handler__renders_only_registered_widgets( array $element_data, bool $expected ) {
		// Act.
		$should_render = $this->make_handlers()->for_id( $element_data['widget']['id'] ?? 'acme/widgets/badge' )->should_render( $element_data );

		// Assert.
		$this->assertSame( $expected, $should_render );
	}

	public function registry_render_provider(): array {
		return [
			'a registered core widget' => [ $this->widget_root( 'elementor/core/icon-button' ), true ],
			'an unknown core widget' => [ $this->widget_root( 'elementor/core/removed' ), false ],
			'a registered third-party widget' => [ $this->widget_root( 'acme/widgets/badge' ), true ],
			'an unregistered third-party widget' => [ $this->widget_root( 'acme/widgets/removed' ), false ],
		];
	}

	public function test_advanced_handler__hides_copies_and_explains_pro_is_missing() {
		// Arrange.
		$handler = $this->make_handlers()->for_id( 'elementor/site/promo-card' );

		// Act.
		$should_render = $handler->should_render( $this->widget_root( 'elementor/site/promo-card' ) );
		$error = $handler->get_missing_error( 'elementor/site/promo-card' );

		// Assert.
		$this->assertFalse( $should_render );
		$this->assertWPError( $error );
	}

	public function test_registry_handler__has_no_missing_error() {
		// Act.
		$error = $this->make_handlers()->for_id( 'acme/widgets/removed' )->get_missing_error( 'acme/widgets/removed' );

		// Assert.
		$this->assertNull( $error );
	}

	private function make_handlers(): Widget_Handlers {
		return Module::make_widget_handlers( fn () => array_fill_keys( self::REGISTERED_IDS, [] ) );
	}

	private function widget_root( string $widget_id ): array {
		return [
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
		];
	}
}
