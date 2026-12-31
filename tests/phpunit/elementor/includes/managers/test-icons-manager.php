<?php
namespace Elementor\Testing\Includes\Managers;

use Elementor\Icons_Manager;
use ElementorEditorTesting\Elementor_Test_Base;
use ReflectionProperty;
use WP_Icon_Collections_Registry;
use WP_Icons_Registry;

class Test_Icons_Manager extends Elementor_Test_Base {
	private $test_icons = [
		'e-test-icons/star' => [
			'label' => 'Star Icon',
			'content' => '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24"><path d="M12 2L2 22h20z"/></svg>',
		],
		'e-test-icons/arrow-right' => [
			'label' => 'Arrow Right',
			'content' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 11h12l-5-5 1.4-1.4L20.8 12 12.4 20.4 11 19l5-5H4z"/></svg>',
		],
	];

	public function setUp(): void {
		parent::setUp();

		$this->reset_icon_tabs();
	}

	public function tearDown(): void {
		if ( class_exists( 'WP_Icons_Registry' ) && function_exists( 'wp_unregister_icon' ) ) {
			$extra_icons = [ 'e-test-icons/outline-star' ];
		foreach ( array_merge( array_keys( $this->test_icons ), $extra_icons ) as $icon_name ) {
				if ( WP_Icons_Registry::get_instance()->is_registered( $icon_name ) ) {
					wp_unregister_icon( $icon_name );
				}
			}
		}

		if ( class_exists( 'WP_Icon_Collections_Registry' ) && function_exists( 'wp_unregister_icon_collection' ) ) {
			foreach ( [ 'e-test-icons', 'e-test-private-icons', '0' ] as $slug ) {
				if ( WP_Icon_Collections_Registry::get_instance()->is_registered( $slug ) ) {
					wp_unregister_icon_collection( $slug );
				}
			}
		}

		$this->reset_icon_tabs();

		parent::tearDown();
	}

	private function reset_icon_tabs() {
		$tabs_property = new ReflectionProperty( Icons_Manager::class, 'tabs' );
		$tabs_property->setAccessible( true );
		$tabs_property->setValue( null, null );
	}

	private function register_test_collection() {
		if ( ! Icons_Manager::is_wp_icon_registry_supported() ) {
			$this->markTestSkipped( 'WordPress Icon Registry is not available on this WordPress version.' );
		}

		wp_register_icon_collection( 'e-test-icons', [
			'label' => 'Test Icons',
		] );

		foreach ( $this->test_icons as $name => $args ) {
			wp_register_icon( $name, $args );
		}
	}

	public function test_wp_icon_tabs_include_public_collections_and_skip_non_public() {
		$this->register_test_collection();

		$supports_public = version_compare( get_bloginfo( 'version' ), '7.2', '>=' );

		if ( $supports_public ) {
			wp_register_icon_collection( 'e-test-private-icons', [
				'label' => 'Private Test Icons',
				'public' => false,
			] );
		}

		$tabs = Icons_Manager::get_icon_manager_tabs();

		$this->assertArrayHasKey( 'wp-icon-e-test-icons', $tabs );
		$this->assertSame( 'wp-icon-e-test-icons', $tabs['wp-icon-e-test-icons']['name'] );
		$this->assertSame( 'Test Icons', $tabs['wp-icon-e-test-icons']['label'] );
		$this->assertSame( 'e-test-icons', $tabs['wp-icon-e-test-icons']['wpIconCollection'] );
		$this->assertTrue( $tabs['wp-icon-e-test-icons']['native'] );
		$this->assertArrayNotHasKey( 'url', $tabs['wp-icon-e-test-icons'] );

		if ( $supports_public ) {
			$this->assertArrayNotHasKey( 'wp-icon-e-test-private-icons', $tabs );
		}
	}

	public function test_collection_with_numeric_string_slug_gets_a_tab() {
		if ( ! Icons_Manager::is_wp_icon_registry_supported() ) {
			$this->markTestSkipped( 'WordPress Icon Registry is not available on this WordPress version.' );
		}

		$this->assertTrue( wp_register_icon_collection( '0', [ 'label' => 'Zero Collection' ] ) );

		$tabs = Icons_Manager::get_icon_manager_tabs();
		$this->assertArrayHasKey( 'wp-icon-0', $tabs );
		$this->assertSame( '0', $tabs['wp-icon-0']['wpIconCollection'] );
	}

	public function test_core_collection_is_registered_as_wordpress_library_tab() {
		if ( ! Icons_Manager::is_wp_icon_registry_supported() || ! WP_Icon_Collections_Registry::get_instance()->is_registered( 'core' ) ) {
			$this->markTestSkipped( 'Core icon collection is not registered.' );
		}

		$tabs = Icons_Manager::get_icon_manager_tabs();

		$this->assertArrayHasKey( 'wp-icon-core', $tabs );
		$this->assertSame( 'core', $tabs['wp-icon-core']['wpIconCollection'] );
		$this->assertNotEmpty( $tabs['wp-icon-core']['label'] );
	}

	public function test_render_wp_icon_returns_inline_svg_with_current_color_and_classes() {
		$this->register_test_collection();

		$html = Icons_Manager::try_get_icon_html(
			[
				'library' => 'wp-icon',
				'value' => 'e-test-icons/star',
			],
			[ 'class' => 'my-icon second-icon' ]
		);

		$this->assertStringContainsString( '<svg', $html );
		$this->assertStringContainsString( 'fill="currentColor"', $html );
		$this->assertStringContainsString( 'my-icon', $html );
		$this->assertStringContainsString( 'second-icon', $html );
		$this->assertMatchesRegularExpression( '/viewbox="0 0 24 24"/i', $html );
		$this->assertStringContainsString( '<path', $html );
	}

	public function test_render_wp_icon_keeps_intrinsic_dimensions() {
		$this->register_test_collection();

		$html = Icons_Manager::try_get_icon_html( [
			'library' => 'wp-icon',
			'value' => 'e-test-icons/star',
		] );

		$this->assertStringContainsString( 'width="48"', $html );
		$this->assertStringContainsString( 'height="48"', $html );
	}

	public function test_render_wp_icon_applies_additional_attributes() {
		$this->register_test_collection();

		$html = Icons_Manager::try_get_icon_html(
			[
				'library' => 'wp-icon',
				'value' => 'e-test-icons/arrow-right',
			],
			[
				'class' => [ 'icon-class', 'extra-class' ],
				'id' => 'custom-wp-icon',
				'data-custom' => 'test',
			]
		);

		$this->assertStringContainsString( 'icon-class', $html );
		$this->assertStringContainsString( 'extra-class', $html );
		$this->assertStringContainsString( 'id="custom-wp-icon"', $html );
		$this->assertStringContainsString( 'data-custom="test"', $html );
	}

	public function test_render_wp_icon_preserves_explicit_fill_none() {
		$this->register_test_collection();

		wp_register_icon( 'e-test-icons/outline-star', [
			'label' => 'Outline Star',
			'content' => '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><path d="M12 2L2 22h20z"/></svg>',
		] );

		$html = Icons_Manager::try_get_icon_html( [
			'library' => 'wp-icon',
			'value' => 'e-test-icons/outline-star',
		] );

		$this->assertStringContainsString( 'fill="none"', $html );
		$this->assertStringNotContainsString( 'fill="currentColor"', $html );
	}

	public function test_render_wp_icon_with_aria_label_is_not_hidden() {
		$this->register_test_collection();

		$html = Icons_Manager::try_get_icon_html(
			[
				'library' => 'wp-icon',
				'value' => 'e-test-icons/star',
			],
			[ 'aria-label' => 'Featured star' ]
		);

		$this->assertStringContainsString( 'aria-label="Featured star"', $html );
		$this->assertStringNotContainsString( 'aria-hidden="true"', $html );
	}

	public function test_render_icon_echoes_wp_icon_html() {
		$this->register_test_collection();

		ob_start();
		$result = Icons_Manager::render_icon( [
			'library' => 'wp-icon',
			'value' => 'e-test-icons/arrow-right',
		] );
		$output = ob_get_clean();

		$this->assertTrue( $result );
		$this->assertStringContainsString( '<svg', $output );
		$this->assertStringContainsString( 'fill="currentColor"', $output );
	}

	public function test_render_wp_icon_returns_empty_for_invalid_or_missing_icon() {
		$this->register_test_collection();

		$invalid_values = [
			'e-test-icons/does-not-exist',
			'not-namespaced',
			'/missing-collection',
			'e-test-icons/',
			'',
		];

		foreach ( $invalid_values as $value ) {
			$this->assertSame( '', Icons_Manager::try_get_icon_html( [
				'library' => 'wp-icon',
				'value' => $value,
			] ) );
		}
	}
}
