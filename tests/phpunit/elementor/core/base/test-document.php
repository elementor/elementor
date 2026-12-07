<?php
namespace Elementor\Testing\Core\Base;

use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Core\Base\Mock\Mock_Template;
use Elementor\Testing\Core\Base\Mock\Mock_Internal_URL;
use Elementor\Testing\Core\Base\Mock\Mock_Popup;

require_once 'mock/mock-internal-url.php';
require_once 'mock/mock-template.php';
require_once 'mock/mock-popup.php';

class Test_Document extends Elementor_Test_Base {

	/**
	 * @var array
	 */
	static $document_mock_default = [
		'settings' => [
			'post_status' => 'publish',
			'background_background' => 'classic',
			'background_color' => '#ffffff',
		],
		'elements' => [
			[
				'id' => 'd50d8c5',
				'elType' => 'section',
				'isInner' => false,
				'settings' => [],
				'elements' => [
					[
						'id' => 'a2e9b68',
						'elType' => 'column',
						'isInner' => false,
						'settings' => [ '_column_size' => 100 ],
						'elements' => [
							[
								'id' => '5a1e8e5',
								'elType' => 'widget',
								'settings' => [
									'style' => 'dots_tribal',
									'text' => 'Divider',
								],
								'elements' => [],
								'widgetType' => 'divider',
							],
						],
					],
				],
			],
		]
	];

	public function test_save() {
		// Arrange.
		require_once __DIR__ . '/document.php';

		$this->act_as_admin();

		$post = $this->factory()->create_and_get_default_post();

		$document = new Document( [
			'post_id' => $post->ID,
		] );

		$expected_document_settings = self::$document_mock_default['settings'];

		// The post status is not saved to the document settings in order to avoid conflicts with `wo_posts.post_status` column.
		unset( $expected_document_settings['post_status'] );

		// Act.
		$document->save( self::$document_mock_default );

		// Assert.
		$this->assertEquals( self::$document_mock_default['elements'], $document->get_elements_data() );
		$this->assertEquals( $expected_document_settings, $document->get_db_document_settings() );
	}

	public function test_should_enqueue_cached_style_allows_non_post_handles() {
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$method = new \ReflectionMethod( $document, 'should_enqueue_cached_style' );
		$method->setAccessible( true );

		$this->assertTrue( $method->invoke( $document, 'elementor-global' ) );
	}

	public function test_should_enqueue_cached_style_skips_post_handles_without_frontend_style() {
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$method = new \ReflectionMethod( $document, 'should_enqueue_cached_style' );
		$method->setAccessible( true );

		$this->assertFalse( $method->invoke( $document, 'elementor-post-123' ) );
	}

	public function test_should_enqueue_cached_style_allows_post_handles_when_frontend_style_is_registered() {
		wp_register_style( 'elementor-frontend', 'https://example.com/frontend.css' );

		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$method = new \ReflectionMethod( $document, 'should_enqueue_cached_style' );
		$method->setAccessible( true );

		$this->assertTrue( $method->invoke( $document, 'elementor-post-123' ) );

		wp_deregister_style( 'elementor-frontend' );
	}

	public function test_on_import_update_dynamic_content__using_on_import_replace_dynamic_content() {
		// Arrange.
		require_once __DIR__ . '/document.php';

		$this->act_as_admin();

		plugin::$instance->widgets_manager->register( new Mock_Popup() );

		$post = $this->factory()->create_and_get_default_post();

		$document = new Document( [
			'post_id' => $post->ID,
		] );

		$replace_data = [
			'post_ids' => [ '22' => '23' ],
			'term_ids' => [ '41' => '42' ],
		];

		$config = self::$document_mock_default[ 'elements' ];

		$widgets = [
			[
				'id' => '75431642',
				'elType' => 'widget',
				'settings' => [
					'popup' => '22',
				],
				'elements' => [],
				'widgetType' => 'popup',
			],
		];

		// Act.

		$config[0]['elements'][0]['elements'] = array_merge( $config[0]['elements'][0]['elements'], $widgets );

		$updated_config = $document::on_import_update_dynamic_content( $config, $replace_data );

		// Assert.

		$this->assertEquals(
			'23',
			$updated_config[0][ 'elements' ][0][ 'elements' ][1][ 'settings' ][ 'popup' ]
		);
	}

	public function test_on_import_update_dynamic_content() {
		// Arrange.
		require_once __DIR__ . '/document.php';

		$this->act_as_admin();

		Plugin::$instance->dynamic_tags->register( new Mock_Internal_URL() );
		plugin::$instance->widgets_manager->register( new Mock_Template() );

		$post = $this->factory()->create_and_get_default_post();

		$document = new Document( [
			'post_id' => $post->ID,
		] );

		$replace_data = [
			'post_ids' => [ '35' => '36', '37' => '38' ],
			'term_ids' => [ '42' => '43' ],
		];

		$config = self::$document_mock_default[ 'elements' ];

		$widgets = [
			[
				'id' => '233273c4',
				'elType' => 'widget',
				'settings' => [
					'__dynamic__' => [
						'link' => '[elementor-tag id="70ab2b2" name="internal-url" settings="%7B%22type%22%3A%22post%22%2C%22post_id%22%3A%2235%22%7D"]',
					],
				],
				'elements' => [],
				'widgetType' => 'button',
			],
			[
				'id' => '75341731',
				'elType' => 'widget',
				'settings' => [
					'template_id' => '37',
				],
				'elements' => [],
				'widgetType' => 'template',
			],
		];

		// Act.

		$config[0]['elements'][0]['elements'] = array_merge( $config[0]['elements'][0]['elements'], $widgets );

		$updated_config = $document::on_import_update_dynamic_content( $config, $replace_data );

		// Assert.

		$this->assertEquals(
			'[elementor-tag id="70ab2b2" name="internal-url" settings="%7B%22type%22%3A%22post%22%2C%22post_id%22%3A%2236%22%7D"]',
			$updated_config[0][ 'elements' ][0][ 'elements' ][1][ 'settings' ][ '__dynamic__' ][ 'link' ]
		);

		$this->assertEquals(
			'38',
			$updated_config[0][ 'elements' ][0][ 'elements' ][2][ 'settings' ][ 'template_id' ]
		);
	}

	// TODO: Full test of get_editor_panel_config.

	public function test_get_editor_panel_config_ensure_default_route() {
		$before_user = wp_get_current_user();

		// Set editor user.
		wp_set_current_user( $this->factory()->get_editor_user()->ID );

		$default_route_excepted = 'panel/elements/categories';
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );

		query_posts( [
			'p' => $document->get_main_id(),
		] );

		the_post();

		$config = $document->get_config();

		$this->assertEquals( $default_route_excepted, $config['panel']['default_route'],
			"Ensure user without design restriction have '$default_route_excepted' as default route");

		add_filter( 'elementor/editor/user/restrictions', function( $restrictions ) {
			$restrictions['editor'] = [ 'design' ];

			return $restrictions;
		} );

		$default_route_excepted = 'panel/page-settings/settings';
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$config = $document->get_config();

		$this->assertEquals( $default_route_excepted, $config['panel']['default_route'],
			"Ensure user with design restriction have '$default_route_excepted' as default route");

		wp_set_current_user( $before_user->ID );
	}

	public function test_filter_admin_row_actions__escapes_edit_url_in_href() {
		// Arrange
		$this->act_as_admin();
		$document = $this->factory()->documents->create_and_get();

		$filter_callback = function( $url ) {
			return 'https://example.org/wp-admin/post.php?post=1&action=elementor&x=" onfocus="x';
		};

		add_filter( 'elementor/document/urls/edit', $filter_callback, PHP_INT_MAX );

		// Act
		$actions = $document->filter_admin_row_actions( [] );

		// Assert
		$this->assertArrayHasKey( 'edit_with_elementor', $actions );

		preg_match( '/href="([^"]*)"/', $actions['edit_with_elementor'], $matches );
		$this->assertNotEmpty( $matches, 'href attribute not found' );

		$href_value = $matches[1];
		$this->assertStringNotContainsString( '"', html_entity_decode( $href_value, ENT_QUOTES ) );

		$this->assertStringNotContainsString( ' onfocus="', $actions['edit_with_elementor'] );

		// Cleanup
		remove_filter( 'elementor/document/urls/edit', $filter_callback, PHP_INT_MAX );
	}

	public function test_get_autosave__creates_autosave_when_not_exists() {
		// Arrange.
		$this->act_as_admin();
		$post = $this->factory()->create_and_get_default_post();
		$document = Plugin::$instance->documents->get( $post->ID );

		// Act.
		$autosave = $document->get_autosave( get_current_user_id(), true );

		// Assert.
		$this->assertInstanceOf( \Elementor\Core\Base\Document::class, $autosave );
		$this->assertNotEquals( $document->get_id(), $autosave->get_id() );
	}

	public function test_save__autosave_outside_ajax_does_not_define_doing_autosave() {
		// Arrange.
		$this->act_as_admin();
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$data = self::$document_mock_default;
		$data['settings']['post_status'] = \Elementor\Core\Base\Document::STATUS_AUTOSAVE;

		// Act.
		$document->save( $data );

		// Assert.
		$this->assertFalse( defined( 'DOING_AUTOSAVE' ) );
	}

	public function test_save__autosave_restores_core_revision_hooks() {
		// Arrange.
		$this->act_as_admin();
		$document = Plugin::$instance->documents->get( $this->factory()->create_and_get_default_post()->ID );
		$data = self::$document_mock_default;
		$data['settings']['post_status'] = \Elementor\Core\Base\Document::STATUS_AUTOSAVE;
		$revision_hooks_during_save = [];

		add_action( 'elementor/document/after_save', function () use ( &$revision_hooks_during_save ) {
			$revision_hooks_during_save = [
				has_action( 'post_updated', 'wp_save_post_revision' ),
				has_action( 'wp_after_insert_post', 'wp_save_post_revision_on_insert' ),
			];
		} );

		// Act.
		$document->save( $data );

		// Assert.
		$this->assertSame( [ false, false ], $revision_hooks_during_save );
		$this->assertSame( 10, has_action( 'post_updated', 'wp_save_post_revision' ) );
		$this->assertSame( 9, has_action( 'wp_after_insert_post', 'wp_save_post_revision_on_insert' ) );
	}

	public function tearDown(): void {
		unset( $_GET['active-document'] );
		unset( $_GET['active-tab'] );

		parent::tearDown();

		remove_action( 'elementor/element/section/section_layout/after_section_start', [ __CLASS__, 'add_external_control' ] );
	}
}
