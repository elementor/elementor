<?php

namespace Elementor\Testing\Modules\AtomicWidgets\Styles;

use Elementor\Modules\AtomicWidgets\Parsers\Style_Parser;
use Elementor\Modules\AtomicWidgets\Styles\Atomic_Styles_Manager;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity_Item;
use Elementor\Modules\AtomicWidgets\Styles\Style_Fonts;
use Elementor\Plugin;
use Elementor\Utils;
use ElementorEditorTesting\Elementor_Test_Base;
use WP_Filesystem_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Atomic_Styles_Manager extends Elementor_Test_Base {
	const LOOP_ITEMS_COUNT = 3;

	private $test_style_key = 'test-style';
	private $test_additional_style_key = 'another-style';
	private $filesystemMock;

	public function setUp(): void {
		parent::setUp();

		require_once ABSPATH . 'wp-admin/includes/class-wp-filesystem-base.php';

		// Mock the filesystem
		$this->filesystemMock = $this->createMock( WP_Filesystem_Base::class );
		$this->filesystemMock->method( 'abspath' )->willReturn( ABSPATH );
		// Atomic write does put_contents(tmp) then move(tmp, final). Default `move` to true so
		// tests that don't care about the write pipeline don't spuriously fall back to a direct
		// overwrite.
		$this->filesystemMock->method( 'move' )->willReturn( true );

		global $wp_filesystem;
		$wp_filesystem = $this->filesystemMock;

		remove_all_actions( 'elementor/atomic-widgets/styles/register' );
		remove_all_actions( 'elementor/frontend/after_enqueue_post_styles' );
	}

	public function tearDown(): void {
		parent::tearDown();

		global $wp_filesystem;
		$wp_filesystem = null;

		global $wp_styles;
		$wp_styles = new \WP_Styles();
	}

	private function get_test_style_defs() {
		return [
			'test-style' => [
				'id' => 'test-style',
				'type' => 'class',
				'variants' => [
					[
						'meta' => [
							'breakpoint' => 'desktop',
						],
						'props' => [
							'color' => 'red',
							'font-family' => [
								'$$type' => 'font-family',
								'value' => 'Poppins',
							],
						],
					],
					[
						'meta' => [
							'breakpoint' => 'desktop',
							'state' => 'hover',
						],
						'props' => [
							'color' => 'yellow',
						],
					],
					[
						'meta' => [
							'breakpoint' => 'mobile',
						],
						'props' => [
							'color' => 'blue',
						],
					],
				],
			],
		];
	}

	private function get_additional_test_style_defs() {
		return [
			'another-style' => [
				'id' => 'another-style',
				'type' => 'class',
				'variants' => [
					[
						'meta' => [
							'breakpoint' => 'desktop',
						],
						'props' => [
							'color' => 'green',
						],
					],
					[
						'meta' => [
							'breakpoint' => 'tablet',
						],
						'props' => [
							'color' => 'yellow',
						],
					],
				],
			],
		];
	}

	public function test_enqueue__uses_css_name_when_distinct_from_id() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return [
				[
					'id' => 'h2',
					'type' => 'class',
					'cssName' => 'e-default-h2',
					'variants' => [
						[
							'meta' => [
								'breakpoint' => 'desktop',
							],
							'props' => [
								'color' => 'red',
							],
						],
					],
				],
			];
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		$this->filesystemMock->expects( $this->once() )
			->method( 'put_contents' )
			->with(
				$this->anything(),
				'.elementor .e-default-h2{color:red;}'
			);

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 100, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );
	}

	public function test_enqueue__enqueues_styles() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		$invoked_count = $this->exactly( 2 );
		$this->filesystemMock->expects( $invoked_count )
			->method( 'put_contents' )
			->willReturnCallback( function ( $file, $content ) use ( $invoked_count ) {
				if ( $invoked_count->getInvocationCount() === 1 ) {
					$this->assertEquals( '.elementor .test-style{font-family:Poppins;color:red;}.elementor .test-style:hover,.elementor .test-style:focus-visible{color:yellow;}', $content );
					return;
				}

				// Enqueues more specific breakpoint last.
				$this->assertEquals( '@media(max-width:767px){.elementor .test-style{color:blue;}}', $content );
			} );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 100, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert
		global $wp_styles;

		$desktop_style = $wp_styles->registered[ $this->test_style_key . '-desktop' ];
		$mobile_style = $wp_styles->registered[ $this->test_style_key . '-mobile' ];

		$cache_validity = new Cache_Validity();
		$version = $cache_validity->get_meta( [ $this->test_style_key ] );

		$this->assertNotEmpty( $desktop_style );
		$this->assertNotEmpty( $mobile_style );
		$this->assertEquals( 'all', $desktop_style->args );
		$this->assertEquals( '(max-width:767px)', $mobile_style->args );
		$this->assertEquals( $version, $desktop_style->ver );
		$this->assertEquals( $version, $mobile_style->ver );

		$this->assertContains( 'Poppins', Plugin::$instance->frontend->fonts_to_enqueue );
	}

	public function test_enqueue__in_request_prints_inline_without_persisting() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();
		$styles_manager->render_in_request();

		$this->filesystemMock->expects( $this->never() )->method( 'put_contents' );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) {
			$styles_manager->register( [ $this->test_style_key ], fn() => $this->get_test_style_defs() );
		}, 100, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act.
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		global $wp_styles;

		$this->assertSame(
			[ '.elementor .test-style{font-family:Poppins;color:red;}.elementor .test-style:hover,.elementor .test-style:focus-visible{color:yellow;}' ],
			$wp_styles->get_data( $this->test_style_key . '-desktop', 'after' )
		);
		$this->assertSame(
			[ '@media(max-width:767px){.elementor .test-style{color:blue;}}' ],
			$wp_styles->get_data( $this->test_style_key . '-mobile', 'after' )
		);
		$this->assertFalse( $wp_styles->registered[ $this->test_style_key . '-desktop' ]->src );
		$this->assertFalse( get_option( Cache_Validity_Item::CACHE_KEY_PREFIX . $this->test_style_key ) );
		$this->assertSame( [], Style_Fonts::make( $this->test_style_key )->get() );
		$this->assertContains( 'Poppins', Plugin::$instance->frontend->fonts_to_enqueue );
	}

	public function test_enqueue__in_request_escapes_style_closing_tags() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();
		$styles_manager->render_in_request();

		$get_style_defs = fn() => [
			[
				'id' => $this->test_style_key,
				'type' => 'class',
				'variants' => [
					[
						'meta' => [
							'breakpoint' => 'desktop',
						],
						'props' => [],
						'custom_css' => [
							'raw' => Utils::encode_string( 'color:red;</STYLE><script>alert(1)</script>' ),
						],
					],
				],
			],
		];

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 100, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act.
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		global $wp_styles;

		$inline_css = implode( '', $wp_styles->get_data( $this->test_style_key . '-desktop', 'after' ) );

		$this->assertStringNotContainsStringIgnoringCase( '</style', $inline_css );
		$this->assertStringContainsString( '<\/STYLE><script>alert(1)</script>', $inline_css );
	}

	public function test_enqueue__with_multiple_styles_from_multiple_keys() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return $this->get_test_style_defs();
		};

		$get_additional_style_defs = function () {
			return $this->get_additional_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		$invoked_count = $this->exactly( 4 );
		$this->filesystemMock->expects( $invoked_count )
			->method( 'put_contents' )
			->willReturnCallback( function ( $file, $content ) use ( $invoked_count ) {
				switch ( $invoked_count->getInvocationCount() ) {
					case 1:
						$this->assertEquals( '.elementor .another-style{color:green;}', $content );
						break;
					case 2:
						$this->assertEquals( '.elementor .test-style{font-family:Poppins;color:red;}.elementor .test-style:hover,.elementor .test-style:focus-visible{color:yellow;}', $content );
						break;
					case 3:
						$this->assertEquals( '@media(max-width:1024px){.elementor .another-style{color:yellow;}}', $content );
						break;
					case 4:
						$this->assertEquals( '@media(max-width:767px){.elementor .test-style{color:blue;}}', $content );
						break;
				}
			} );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_additional_style_defs ) {
			$styles_manager->register( [ $this->test_additional_style_key ], $get_additional_style_defs );
		}, 10, 1 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 20, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert
		global $wp_styles;

		$style_desktop = $wp_styles->registered[ $this->test_style_key . '-desktop' ];
		$style_mobile = $wp_styles->registered[ $this->test_style_key . '-mobile' ];
		$additional_style_tablet = $wp_styles->registered[ $this->test_additional_style_key . '-tablet' ];
		$additional_style_desktop = $wp_styles->registered[ $this->test_additional_style_key . '-desktop' ];

		$cache_validity = new Cache_Validity();
		$style_version = $cache_validity->get_meta( [ $this->test_style_key ] );
		$additional_style_version = $cache_validity->get_meta( [ $this->test_additional_style_key ] );

		$this->assertNotEmpty( $style_desktop );
		$this->assertNotEmpty( $style_mobile );
		$this->assertNotEmpty( $additional_style_tablet );
		$this->assertNotEmpty( $additional_style_desktop );

		$this->assertEquals( 'all', $style_desktop->args );
		$this->assertEquals( '(max-width:767px)', $style_mobile->args );
		$this->assertEquals( 'all', $additional_style_desktop->args );
		$this->assertEquals( '(max-width:1024px)', $additional_style_tablet->args );
		$this->assertEquals( $style_version, $style_desktop->ver );
		$this->assertEquals( $style_version, $style_mobile->ver );
		$this->assertEquals( $additional_style_version, $additional_style_desktop->ver );
		$this->assertEquals( $additional_style_version, $additional_style_tablet->ver );
	}

	public function test_enqueue__calls_get_styles_once_for_each_key_with_multiple_breakpoints() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$call_count = 0;
		$get_style_defs = function () use ( &$call_count ) {
			++$call_count;
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 20, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act.
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$this->assertEquals( 1, $call_count );
	}

	public function test_enqueue__not_enqueues_styles_when_no_post_ids() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) {
			$styles_manager->register(
				[ $this->test_style_key ],
				fn () => $this->get_test_style_defs(),
			);
		}, 10, 1 );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert
		global $wp_styles;
		$this->assertArrayNotHasKey( $this->test_style_key . '-desktop', $wp_styles->registered );
	}

	public function test_enqueue__not_executing_get_styles_more_than_once() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();
		$call_count = 0;

		$get_style_defs = function () use ( &$call_count ) {
			++$call_count;

			return $this->get_test_style_defs();
		};

		// After the first render, self-heal now checks that the on-disk file exists and is
		// non-empty before trusting the cache. Simulate a healthy filesystem so the second
		// render treats the cache as valid.
		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'size' )->willReturn( 1024 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert
		global $wp_styles;
		$this->assertArrayHasKey( $this->test_style_key . '-desktop', $wp_styles->registered );

		// Ensure get_styles was called only once
		$this->assertEquals( 1, $call_count );

		// Act
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert again to ensure no additional calls
		$this->assertArrayHasKey( $this->test_style_key . '-desktop', $wp_styles->registered );

		$this->assertEquals( 1, $call_count, 'get_styles should not be called again' );
	}

	public function test_parse_style_with_custom_css() {
		// Arrange
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'Test Style',
			'variants' => [
				[
					'props' => [ 'color' => 'red' ],
					'meta' => [ 'breakpoint' => 'desktop', 'state' => null ],
					'custom_css' => [ 'raw' => Utils::encode_string( 'background: yellow;' ) ],
				],
			],
		];
		$schema = [ 'color' => [ 'type' => 'string' ] ];
		$parser = new Style_Parser( $schema );

		// Act
		$result = $parser->parse( $style );
		$parsed = $result->unwrap();

		// Assert
		$this->assertArrayHasKey( 'custom_css', $parsed['variants'][0] );
		$this->assertEquals( 'background: yellow;', Utils::decode_string( $parsed['variants'][0]['custom_css']['raw'] ) );
	}

	public function test_parse_style_with_custom_css_multiple_rules() {
		// Arrange
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'Test Style',
			'variants' => [
				[
					'props' => [ 'color' => 'red' ],
					'meta' => [ 'breakpoint' => 'desktop', 'state' => null ],
					'custom_css' => [ 'raw' => Utils::encode_string( 'background: yellow; color: red;' ) ],
				],
			],
		];
		$schema = [ 'color' => [ 'type' => 'string' ] ];
		$parser = new Style_Parser( $schema );

		// Act
		$result = $parser->parse( $style );
		$parsed = $result->unwrap();

		// Assert
		$this->assertArrayHasKey( 'custom_css', $parsed['variants'][0] );
		$this->assertStringContainsString( 'background: yellow;', Utils::decode_string( $parsed['variants'][0]['custom_css']['raw'] ) );
		$this->assertStringContainsString( 'color: red;', Utils::decode_string( $parsed['variants'][0]['custom_css']['raw'] ) );
	}

	public function test_clear_files__invalidates_cache_for_path() {
		// Arrange
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'delete' )->willReturn( true );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$cache_validity = new Cache_Validity();
		$version_before = $cache_validity->get_meta( [ $this->test_style_key ] );
		$this->assertNotNull( $version_before, 'Cache should have version before clear' );

		// Act
		do_action( 'elementor/atomic-widgets/styles/clear', [ $this->test_style_key ] );

		// Assert
		$is_valid = $cache_validity->is_valid( [ $this->test_style_key ] );
		$this->assertFalse( $is_valid, 'Cache should be invalidated after clear' );
	}

	public function test_invalidate__invalidates_cache_without_deleting_files() {
		// Arrange
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'size' )->willReturn( 100 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$this->filesystemMock->expects( $this->never() )->method( 'delete' );

		// Act
		do_action( 'elementor/atomic-widgets/styles/invalidate', [ $this->test_style_key ] );

		// Assert
		$this->assertFalse( ( new Cache_Validity() )->is_valid( [ $this->test_style_key ] ) );
	}

	public function test_clear_files__does_not_fail_when_files_do_not_exist() {
		// Arrange
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( false );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$this->filesystemMock->expects( $this->never() )->method( 'delete' );

		// Act
		do_action( 'elementor/atomic-widgets/styles/clear', [ $this->test_style_key ] );

		// Assert - no exception thrown
		$this->assertTrue( true, 'Clear should not fail when files do not exist' );
	}

	public function test_clear_files__with_nested_path_deletes_all_descendant_files() {
		// Arrange
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$nested_cache_key_1 = [ $this->test_style_key, '123', 'frontend' ];
		$nested_cache_key_2 = [ $this->test_style_key, '456', 'preview' ];

		$get_style_defs_1 = function () {
			return $this->get_test_style_defs();
		};

		$get_style_defs_2 = function () {
			return $this->get_additional_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs_1, $nested_cache_key_1 ) {
			$styles_manager->register( $nested_cache_key_1, $get_style_defs_1 );
		}, 10, 1 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs_2, $nested_cache_key_2 ) {
			$styles_manager->register( $nested_cache_key_2, $get_style_defs_2 );
		}, 20, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$deleted_files = [];
		$this->filesystemMock->method( 'delete' )
			->willReturnCallback( function ( $path ) use ( &$deleted_files ) {
				$deleted_files[] = $path;
				return true;
			} );

		// Act
		do_action( 'elementor/atomic-widgets/styles/clear', [ $this->test_style_key ] );

		// Assert
		$this->assertGreaterThan( 0, count( $deleted_files ), 'Expected descendant files to be deleted' );

		$deleted_handles = array_map( function ( $path ) {
			return basename( $path, '.css' );
		}, $deleted_files );

		$this->assertContains( implode( '-', $nested_cache_key_1 ) . '-desktop', $deleted_handles );
		$this->assertContains( implode( '-', $nested_cache_key_1 ) . '-mobile', $deleted_handles );
		$this->assertContains( implode( '-', $nested_cache_key_2 ) . '-desktop', $deleted_handles );
		$this->assertContains( implode( '-', $nested_cache_key_2 ) . '-tablet', $deleted_handles );
	}

	public function test_clear_files__should_not_clear_files_not_under_the_given_path() {
		// Arrange
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$nested_cache_key_1 = [ $this->test_style_key, '123', 'frontend' ];
		$nested_cache_key_2 = [ $this->test_style_key, '456', 'preview' ];

		$get_style_defs_1 = function () {
			return $this->get_test_style_defs();
		};

		$get_style_defs_2 = function () {
			return $this->get_additional_test_style_defs();
		};

		$upload_dir = wp_upload_dir();
		$base_path = trailingslashit( $upload_dir['basedir'] ) . 'elementor/css/';
		$existing_files = [
			$base_path . implode( '-', $nested_cache_key_1 ) . '-desktop.css',
			$base_path . implode( '-', $nested_cache_key_1 ) . '-mobile.css',
			$base_path . implode( '-', $nested_cache_key_2 ) . '-desktop.css',
			$base_path . implode( '-', $nested_cache_key_2 ) . '-tablet.css',
		];

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		$this->filesystemMock->method( 'exists' )
			->willReturnCallback( function ( $path ) use ( &$existing_files ) {
				return in_array( $path, $existing_files, true );
			} );

		$this->filesystemMock->method( 'delete' )
			->willReturnCallback( function ( $path ) use ( &$existing_files ) {
				$key = array_search( $path, $existing_files, true );
				if ( false !== $key ) {
					unset( $existing_files[ $key ] );
				}
				return true;
			} );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs_1, $nested_cache_key_1 ) {
			$styles_manager->register( $nested_cache_key_1, $get_style_defs_1 );
		}, 10, 1 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs_2, $nested_cache_key_2 ) {
			$styles_manager->register( $nested_cache_key_2, $get_style_defs_2 );
		}, 20, 1 );

		do_action( 'elementor/post/render', 1 );

		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$this->assertCount( 4, $existing_files, 'All nested files should exist before clear' );

		// Act
		do_action( 'elementor/atomic-widgets/styles/clear', $nested_cache_key_1 );

		// Assert
		$this->assertCount( 2, $existing_files, 'No nested breakpoint files should remain after clear' );

		$remaining_files_with_key = array_filter( $existing_files, function ( $file ) use ( $nested_cache_key_2 ) {
			return strpos( $file, implode( '-', $nested_cache_key_2 ) ) !== false;
		} );

		$this->assertCount( 2, $remaining_files_with_key, 'All files not nested under the provided keys should remain' );
	}

	public function test_self_heal__regenerates_across_renders_when_file_goes_missing() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$call_count = 0;
		$get_style_defs = function () use ( &$call_count ) {
			++$call_count;
			return $this->get_test_style_defs();
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		// Simulate an unhealthy filesystem: files never observed on disk. That mimics the
		// external-eviction scenario the manager needs to self-heal from (ED-24903).
		$this->filesystemMock->method( 'exists' )->willReturn( false );
		$this->filesystemMock->method( 'size' )->willReturn( 0 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$this->assertEquals( 1, $call_count, 'First render invokes get_styles once' );

		// Act - next request: files are still missing on disk.
		$this->simulate_next_request();
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert - CSS_Files_Manager notices the missing files (should_exist=true but exists=false)
		// and re-invokes get_styles to regenerate.
		$this->assertEquals(
			2,
			$call_count,
			'get_styles must be called again when should_exist=true but the file is missing on disk'
		);
	}

	public function test_self_heal__legit_empty_breakpoint_stays_cached_across_renders() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$call_count = 0;
		// Only desktop; other breakpoints legitimately have no CSS for this style.
		$get_style_defs = function () use ( &$call_count ) {
			++$call_count;
			return [
				'test-style' => [
					'id' => 'test-style',
					'type' => 'class',
					'variants' => [
						[
							'meta' => [ 'breakpoint' => 'desktop' ],
							'props' => [ 'color' => 'red' ],
						],
					],
				],
			];
		};

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		// Desktop file exists after the write; all other breakpoints (mobile, tablet, ...)
		// legitimately have no file. The manager must not treat their absence as broken cache.
		$this->filesystemMock->method( 'exists' )
			->willReturnCallback( fn( $path ) => str_contains( $path, '-desktop.css' ) );
		$this->filesystemMock->method( 'size' )->willReturn( 512 );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$this->assertEquals( 1, $call_count );

		// Act - next request.
		$this->simulate_next_request();
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert - no regeneration for breakpoints that legitimately produced no CSS.
		$this->assertEquals(
			1,
			$call_count,
			'Empty breakpoints must not force a regeneration on subsequent requests'
		);
	}

	public function test_write_failure__does_not_mark_breakpoint_cache_valid() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$get_style_defs = function () {
			return [
				'test-style' => [
					'id' => 'test-style',
					'type' => 'class',
					'variants' => [
						[
							'meta' => [ 'breakpoint' => 'desktop' ],
							'props' => [ 'color' => 'red' ],
						],
					],
				],
			];
		};

		// Simulate a filesystem where the atomic write leg fails: tmp write returns false.
		$this->filesystemMock->method( 'put_contents' )->willReturn( false );

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( $get_style_defs ) {
			$styles_manager->register( [ $this->test_style_key ], $get_style_defs );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );

		// Act.
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$cache_validity = new Cache_Validity();

		$this->assertFalse(
			$cache_validity->is_valid( [ $this->test_style_key, 'desktop' ] ),
			'Write failures must leave the breakpoint cache invalid so the next request retries'
		);

		global $wp_styles;
		$this->assertArrayNotHasKey(
			$this->test_style_key . '-desktop',
			$wp_styles->registered,
			'A failed write must not enqueue a broken asset URL'
		);
	}

	public function test_enqueue__skips_repeated_passes_without_newly_rendered_posts() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );

		$register_calls = 0;
		$get_styles_calls = 0;

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( &$register_calls, &$get_styles_calls ) {
			++$register_calls;

			$styles_manager->register( [ $this->test_style_key ], function () use ( &$get_styles_calls ) {
				++$get_styles_calls;

				return $this->get_test_style_defs();
			} );
		}, 10, 1 );

		// Act.
		for ( $i = 0; $i < self::LOOP_ITEMS_COUNT; $i++ ) {
			do_action( 'elementor/post/render', 1 );
			do_action( 'elementor/frontend/after_enqueue_post_styles' );
		}

		// Assert.
		$this->assertSame( 1, $register_calls );
		$this->assertSame( 1, $get_styles_calls );
	}

	public function test_enqueue__later_pass_regenerates_only_new_or_invalid_styles() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'size' )->willReturn( 1024 );

		$registered_post_ids = [];
		$get_styles_calls = [];

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager, $post_ids ) use ( &$registered_post_ids, &$get_styles_calls ) {
			$registered_post_ids[] = $post_ids;

			foreach ( $post_ids as $post_id ) {
				$styles_manager->register( [ $this->test_style_key, $post_id ], function () use ( $post_id, &$get_styles_calls ) {
					$get_styles_calls[ $post_id ] = ( $get_styles_calls[ $post_id ] ?? 0 ) + 1;

					return $this->get_test_style_defs();
				} );
			}
		}, 10, 2 );

		// Act.
		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		do_action( 'elementor/post/render', 2 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		global $wp_styles;

		$this->assertSame( [ [ 1 ], [ 1, 2 ] ], $registered_post_ids );
		$this->assertSame( [ 1 => 1, 2 => 1 ], $get_styles_calls );
		$this->assertArrayHasKey( $this->test_style_key . '-2-desktop', $wp_styles->registered );
	}

	public function test_enqueue__later_pass_retries_styles_whose_write_failed() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$is_write_failing = true;
		$this->filesystemMock->method( 'put_contents' )->willReturnCallback( function () use ( &$is_write_failing ) {
			return ! $is_write_failing;
		} );

		$get_styles_calls = 0;

		add_action( 'elementor/atomic-widgets/styles/register', function ( $styles_manager ) use ( &$get_styles_calls ) {
			$styles_manager->register( [ $this->test_style_key ], function () use ( &$get_styles_calls ) {
				++$get_styles_calls;

				return $this->get_test_style_defs();
			} );
		}, 10, 1 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		$is_write_failing = false;

		// Act.
		do_action( 'elementor/post/render', 2 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		global $wp_styles;

		$this->assertSame( 2, $get_styles_calls );
		$this->assertArrayHasKey( $this->test_style_key . '-desktop', $wp_styles->registered );
	}

	public function test_enqueue__cold_pass_writes_once_per_root_and_warm_pass_writes_zero() {
		// Arrange.
		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'size' )->willReturn( 512 );

		$related_root = $this->test_style_key . '_related';

		$writes = [
			$this->test_style_key => 0,
			$related_root => 0,
		];

		foreach ( array_keys( $writes ) as $root ) {
			add_filter( 'pre_update_option_' . Cache_Validity_Item::CACHE_KEY_PREFIX . $root, function ( $value ) use ( &$writes, $root ) {
				++$writes[ $root ];

				return $value;
			} );
		}

		add_action( 'elementor/atomic-widgets/styles/register', function ( $manager, $post_ids ) use ( $related_root ) {
			// Mirrors Atomic_Global_Styles::persist_relation_maps creating its own Cache_Validity instance.
			$relation_cache = new Cache_Validity();

			foreach ( $post_ids as $post_id ) {
				$relation_cache->validate( [ $related_root, $post_id, 'frontend' ], [ 100 + $post_id ] );
				$manager->register( [ $this->test_style_key, $post_id ], fn () => $this->get_test_style_defs() );
			}
		}, 10, 2 );

		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/post/render', 2 );
		do_action( 'elementor/post/render', 3 );

		// Act - cold pass.
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$this->assertSame( 1, $writes[ $this->test_style_key ] );
		$this->assertSame( 1, $writes[ $related_root ] );

		// Act - warm pass on a fresh request.
		$writes[ $this->test_style_key ] = 0;
		$writes[ $related_root ] = 0;

		$this->simulate_next_request();
		do_action( 'elementor/post/render', 2 );
		do_action( 'elementor/post/render', 3 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$this->assertSame( 0, $writes[ $this->test_style_key ] );
		$this->assertSame( 0, $writes[ $related_root ] );

		delete_option( Cache_Validity_Item::CACHE_KEY_PREFIX . $related_root );
	}

	public function test_enqueue__later_pass_regenerates_after_concurrent_root_invalidation() {
		// Arrange.
		global $wpdb;

		$styles_manager = new Atomic_Styles_Manager();
		$styles_manager->register_hooks();

		$this->filesystemMock->method( 'put_contents' )->willReturn( true );
		$this->filesystemMock->method( 'exists' )->willReturn( true );
		$this->filesystemMock->method( 'size' )->willReturn( 512 );

		$option = Cache_Validity_Item::CACHE_KEY_PREFIX . $this->test_style_key;
		$cache_validity = new Cache_Validity();
		$cache_validity->validate( [ $this->test_style_key, 99 ], 'existing' );

		$get_styles_calls = [];
		$is_invalidation_injected = false;

		add_action( 'elementor/atomic-widgets/styles/register', function ( $manager, $post_ids ) use ( &$get_styles_calls, &$is_invalidation_injected, $wpdb, $option ) {
			foreach ( $post_ids as $post_id ) {
				$manager->register( [ $this->test_style_key, $post_id ], function () use ( $post_id, &$get_styles_calls, &$is_invalidation_injected, $wpdb, $option ) {
					$get_styles_calls[ $post_id ] = ( $get_styles_calls[ $post_id ] ?? 0 ) + 1;

					if ( ! $is_invalidation_injected ) {
						$is_invalidation_injected = true;
						$wpdb->delete( $wpdb->options, [ 'option_name' => $option ] );
					}

					return $this->get_test_style_defs();
				} );
			}
		}, 10, 2 );

		// Act - first pass races a concurrent clear of the whole root.
		do_action( 'elementor/post/render', 1 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$this->assertFalse( $cache_validity->is_valid( [ $this->test_style_key, 1 ] ) );

		// Act - second pass in the same request.
		do_action( 'elementor/post/render', 2 );
		do_action( 'elementor/frontend/after_enqueue_post_styles' );

		// Assert.
		$this->assertSame( [ 1 => 2, 2 => 1 ], $get_styles_calls );

		wp_cache_flush();
		$this->assertTrue( $cache_validity->is_valid( [ $this->test_style_key, 1, 'desktop' ] ) );
		$this->assertTrue( $cache_validity->is_valid( [ $this->test_style_key, 2, 'desktop' ] ) );
	}

	private function simulate_next_request(): void {
		remove_all_actions( 'elementor/frontend/after_enqueue_post_styles' );
		remove_all_actions( 'elementor/post/render' );
		remove_all_actions( 'elementor/atomic-widgets/styles/clear' );

		wp_cache_flush();

		( new Atomic_Styles_Manager() )->register_hooks();

		do_action( 'elementor/post/render', 1 );
	}
}
