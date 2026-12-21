<?php
namespace Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Processes;

use Elementor\App\Modules\ImportExportCustomization\Module;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Elementor_Content;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Plugins;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Site_Settings;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Taxonomies;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Templates;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Wp_Content;
use Elementor\App\Modules\ImportExportCustomization\Processes\Import;
use Elementor\App\Modules\ImportExportCustomization\Utils as ImportExportCustomizationUtils;
use Elementor\Core\Settings\Page\Manager as PageManager;
use Elementor\Core\Utils\Collection;
use Elementor\Core\Utils\Plugins_Manager;
use Elementor\Core\Wp_Api;
use Elementor\Plugin;
use Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Test_Module;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor
 * @group Elementor/ImportExportCustomization
 * @group Elementor/ImportExportCustomization/Processes
 *
 * @group kit-import-export-customization
 */
class Test_Import extends Elementor_Test_Base {
	const MOCK_KIT_ZIP_PATH = __DIR__ . '/../mock/sample-kit.zip';

	private $original_wp_api;

	public function tearDown(): void {
		if ( $this->original_wp_api ) {
			Plugin::$instance->wp = $this->original_wp_api;
			$this->original_wp_api = null;
		}

		parent::tearDown();
	}

	private function mock_installed_plugins( array $installed_plugins, array $active_plugins = [] ): void {
		$this->original_wp_api = Plugin::$instance->wp;

		$wp_api_mock = $this->getMockBuilder( Wp_Api::class )
			->onlyMethods( [ 'get_plugins', 'is_plugin_active' ] )
			->getMock();

		$wp_api_mock->method( 'get_plugins' )->willReturn( new Collection( array_map( function ( $name ) {
			return [ 'Name' => $name ];
		}, $installed_plugins ) ) );

		$wp_api_mock->method( 'is_plugin_active' )->willReturnCallback( function ( $plugin ) use ( $active_plugins ) {
			return in_array( $plugin, $active_plugins, true );
		} );

		Plugin::$instance->wp = $wp_api_mock;
	}

	// Test the import all process, which include all the kit content:
	// The plugins, site-settings, taxonomies ( for Elementor and WP including CPT taxonomy - tests_tax ),
	// Elementor content, WP content ( including CPTs - tests, sectests ).
	public function test_run__import_all() {
		// Arrange
<<<<<<< HEAD
		$this->act_as_admin();
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
=======
		$this->act_as_admin_or_network_admin();
>>>>>>> 3b8e777c6b (Internal: Consolidated fixes for release/stable [ED-27033] (#38865))
		register_post_type( 'tests' );
		register_post_type( 'sectests' );
		register_taxonomy( 'tests_tax', [ 'tests' ], [] );

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->once() )
			->method( 'install' )
			->willReturn( [
				'succeeded' => [
					'elementor/elementor.php',
					'elementor-pro/elementor-pro.php',
				]
			] );

		$plugins_manager_mock->expects( $this->once() )
			->method( 'activate' )
			->willReturn( [
				'succeeded' => [
					'elementor/elementor.php',
					'elementor-pro/elementor-pro.php',
				]
			] );

		$extraction_result = Plugin::$instance->uploads_manager->extract_and_validate_zip( static::MOCK_KIT_ZIP_PATH, [ 'json', 'xml' ] );
		$session = $extraction_result['extraction_directory'];
		$import = new Import( $session );
		$manifest = $import->get_manifest();

		$theme_upgrader_mock = $this->getMockBuilder( \Theme_Upgrader::class )
			->getMock();

		$site_settings_runner = $this->getMockBuilder( Site_Settings::class )
			->onlyMethods( [ 'get_theme_upgrader'] )
			->getMock();
		$site_settings_runner->method( 'get_theme_upgrader' )->willReturn( $theme_upgrader_mock );

		$import->register( new Plugins( $plugins_manager_mock ) );
		$import->register( $site_settings_runner );
		$import->register( new Taxonomies() );
		$import->register( new Templates() );
		$import->register( new Elementor_Content() );
		$import->register( new Wp_Content() );

		// Act
		$result = $import->run();

		// Assert
		$this->assertEquals( [ 'Elementor', 'Elementor Pro' ], $result['plugins']);

		$this->assertIsArray( $result['site-settings'] );
		$this->assertArrayHasKey( 'imported_kit_id', $result['site-settings'] );
		$this->assertArrayHasKey( 'system_colors', $result['site-settings'] );
		$this->assertArrayHasKey( 'custom_colors', $result['site-settings'] );
		$this->assertArrayHasKey( 'system_typography', $result['site-settings'] );
		$this->assertArrayHasKey( 'custom_typography', $result['site-settings'] );

		// Assert that site settings imported without changes.
		$site_settings = $this->get_site_settings();
		$expected_settings = $this->get_mock_site_settings();
		$this->assert_array_included_in_array( $expected_settings, $site_settings );

		$this->assert_valid_taxonomies( $result );
		$this->assertCount( 1, $result['content']['post']['succeed'] );
		$this->assertCount( 1, $result['content']['page']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['post']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['page']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['tests']['succeed'] );
		$this->assertCount( 9, $result['wp-content']['nav_menu_item']['succeed'] );

		$this->assert_valid_terms_with_elementor_content( $result, $manifest );
		$this->assert_valid_terms_with_wp_content( $result );
		Test_Module::assert_valid_import_session( $this, $import->get_session_id() );

		// Cleanups
		unregister_taxonomy_for_object_type( 'tests_tax', 'tests' );
		unregister_post_type( 'tests' );
		unregister_post_type( 'sectests' );
	}

	public function test_run__fail_when_not_registered_runners() {
		// Expect
		$this->expectException( \Exception::class );
		$this->expectExceptionMessage( 'Couldn’t execute the import process because no import runners have been specified. Try again by specifying import runners.' );

		// Arrange
		$import = new Import( static::MOCK_KIT_ZIP_PATH, [] );

		// Act
		$import->run();
	}

	public function test_run__import_plugins_all_plugins_by_default() {
		// Arrange
		$this->act_as_admin_or_network_admin();

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->once() )
			->method( 'install' )
			->willReturn( [
				'succeeded' => [
					'elementor/elementor.php',
					'elementor-pro/elementor-pro.php',
				]
			] );

		$plugins_manager_mock->expects( $this->once() )
			->method( 'activate' )
			->willReturn( [
				'succeeded' => [
					'elementor/elementor.php',
					'elementor-pro/elementor-pro.php',
				]
			] );

		$import_settings = [
			'include' => [ 'plugins' ],
		];

		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Plugins( $plugins_manager_mock ) );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 1, $result );
		$this->assertEquals( [ 'Elementor', 'Elementor Pro' ], $result['plugins'] );

		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( [ 'plugins' => [] ], array_pop( $import_sessions_options )['runners'] );
	}

	public function test_run__import_plugins_selected_plugin() {
		// Arrange
		$this->act_as_admin_or_network_admin();

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->once() )
			->method( 'install' )
			->willReturn( [ 'succeeded' => [
				'elementor/elementor.php',
			] ] );

		$plugins_manager_mock->expects( $this->once() )
			->method( 'activate' )
			->willReturn( [ 'succeeded' => [
				'elementor/elementor.php',
			] ] );

		$import_settings = [
			'include' => [ 'plugins' ],
			'plugins' => [
				[
					'name' => 'Elementor',
					'plugin' => 'elementor/elementor',
					'pluginUri' => 'https://elementor.com/?utm_source=wp-plugins&#038;utm_campaign=plugin-uri&#038;utm_medium=wp-dash',
					'version' => '3.6.5',
				],
			],
		];

		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Plugins( $plugins_manager_mock ) );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 1, $result );
		$this->assertEquals( [ 'Elementor', ], $result['plugins'] );

		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( [ 'plugins' => [] ], array_pop( $import_sessions_options )['runners'] );
	}

	public function test_run__import_site_settings() {
		// Arrange
<<<<<<< HEAD
		$this->act_as_admin();
		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}
=======
		$this->act_as_admin_or_network_admin();
>>>>>>> 3b8e777c6b (Internal: Consolidated fixes for release/stable [ED-27033] (#38865))

		$previous_active_theme = wp_get_theme();

		$previous_kit_id = Plugin::$instance->kits_manager->get_previous_id();
		$active_kit_id = Plugin::$instance->kits_manager->get_active_id();

		$import_settings = [
			'include' => [ 'settings' ],
		];
		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );

		$extracted_directory_path = $import->get_extracted_directory_path();
		$site_settings = ImportExportCustomizationUtils::read_json_file( $extracted_directory_path . 'site-settings' );
		$expected_custom_colors = $site_settings['settings']['custom_colors'];
		$expected_custom_typography =  $site_settings['settings']['custom_typography'];
		$expected_theme =  $site_settings['theme'];

		$theme_upgrader_mock = $this->getMockBuilder( \Theme_Upgrader::class )
			->onlyMethods( [ 'install' ] )
			->getMock();

		$theme_upgrader_mock
			->expects( $this->once() )
			->method( 'install' )
			->with( "https://downloads.wordpress.org/theme/{$expected_theme['slug']}.{$expected_theme['version']}.zip" )
			->willReturn( true );

		$site_settings_runner = $this->getMockBuilder( Site_Settings::class )
			->onlyMethods( [ 'get_theme_upgrader' ] )
			->getMock();
		$site_settings_runner->method( 'get_theme_upgrader' )->willReturn( $theme_upgrader_mock );

		$import->register( $site_settings_runner );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 2, $result );
		$this->assertIsArray( $result['site-settings'] );
		$this->assertArrayHasKey( 'imported_kit_id', $result['site-settings'] );
		$this->assertArrayHasKey( 'system_colors', $result['site-settings'] );
		$this->assertArrayHasKey( 'custom_colors', $result['site-settings'] );
		$this->assertArrayHasKey( 'system_typography', $result['site-settings'] );
		$this->assertArrayHasKey( 'custom_typography', $result['site-settings'] );
		$this->assertCount( 1, $result['theme']['succeed'] );

		$expected_runners = [
			'site-settings' => [
				'previous_kit_id' => $previous_kit_id,
				'active_kit_id' => $active_kit_id,
				'imported_kit_id' => Plugin::$instance->kits_manager->get_active_id(),
				'installed_theme' => $expected_theme['slug'],
				'activated_theme' => null,
				'previous_active_theme' => [
					'slug' => $previous_active_theme->get_stylesheet(),
					'version' => $previous_active_theme->get( 'Version' ),
				],
				'previous_experiments' => [],
				'imported_experiments' => [],
			],
		];
		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );

		$this->assertEquals( $expected_runners, array_pop( $import_sessions_options )['runners'] );

		$new_active_kit = Plugin::$instance->kits_manager->get_active_kit();
		$this->assertEquals( 'Imported Kit', $new_active_kit->get_post()->post_title );

		$new_settings = $new_active_kit->get_meta( PageManager::META_KEY );
		$this->assertEquals( $expected_custom_colors, $new_settings['custom_colors'] );
		$this->assertEquals( $expected_custom_typography, $new_settings['custom_typography'] );
	}

	public function test_run__import_plugins_skips_plugins_the_user_cannot_activate() {
		// Arrange
		$this->act_as_editor();
		$this->mock_installed_plugins( [
			'elementor/elementor.php' => 'Elementor',
			'elementor-pro/elementor-pro.php' => 'Elementor Pro',
		] );

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->never() )->method( 'install' );
		$plugins_manager_mock->expects( $this->never() )->method( 'activate' );

		$import = new Import( static::MOCK_KIT_ZIP_PATH, [ 'include' => [ 'plugins' ] ] );
		$import->register( new Plugins( $plugins_manager_mock ) );

		// Act
		$result = $import->run();

		// Assert
		$this->assertEmpty( $result['plugins'] );
		$this->assertEquals( [ 'Elementor', 'Elementor Pro' ], $result['plugins_skipped'] );
	}

	public function test_run__import_plugins_keeps_already_active_plugins_without_activate_permission() {
		// Arrange
		$this->act_as_editor();
		$this->mock_installed_plugins(
			[ 'elementor/elementor.php' => 'Elementor' ],
			[ 'elementor/elementor.php' ]
		);

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->once() )
			->method( 'install' )
			->with( [ 'elementor/elementor.php' ] )
			->willReturn( [ 'succeeded' => [ 'elementor/elementor.php' ] ] );

		$plugins_manager_mock->expects( $this->once() )
			->method( 'activate' )
			->willReturn( [ 'succeeded' => [ 'elementor/elementor.php' ] ] );

		$import = new Import( static::MOCK_KIT_ZIP_PATH, [
			'include' => [ 'plugins' ],
			'plugins' => [
				[
					'name' => 'Elementor',
					'plugin' => 'elementor/elementor',
					'version' => '3.6.5',
				],
			],
		] );
		$import->register( new Plugins( $plugins_manager_mock ) );

		// Act
		$result = $import->run();

		// Assert
		$this->assertEquals( [ 'Elementor' ], $result['plugins'] );
		$this->assertArrayNotHasKey( 'plugins_skipped', $result );
	}

	public function test_run__import_plugins_skips_missing_plugins_without_install_permission() {
		// Arrange
		$this->act_as_admin();
		$this->mock_installed_plugins( [] );

		$deny_install_plugins = function ( $allcaps ) {
			$allcaps['install_plugins'] = false;

			return $allcaps;
		};
		add_filter( 'user_has_cap', $deny_install_plugins );

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->never() )->method( 'install' );

		$import = new Import( static::MOCK_KIT_ZIP_PATH, [
			'include' => [ 'plugins' ],
			'plugins' => [
				[
					'name' => 'Not Installed Plugin',
					'plugin' => 'not-installed-plugin/not-installed-plugin',
					'version' => '1.0.0',
				],
			],
		] );
		$import->register( new Plugins( $plugins_manager_mock ) );

		// Act
		$result = $import->run();

		remove_filter( 'user_has_cap', $deny_install_plugins );

		// Assert
		$this->assertEmpty( $result['plugins'] );
		$this->assertEquals( [ 'Not Installed Plugin' ], $result['plugins_skipped'] );
	}

	public function test_run__import_site_settings_does_not_install_theme_without_install_themes_capability() {
		// Arrange
		$this->act_as_admin();

		$deny_install_themes = function ( $allcaps ) {
			$allcaps['install_themes'] = false;

			return $allcaps;
		};
		add_filter( 'user_has_cap', $deny_install_themes );

		$import = new Import( static::MOCK_KIT_ZIP_PATH, [ 'include' => [ 'settings' ] ] );

		$theme_upgrader_mock = $this->getMockBuilder( \Theme_Upgrader::class )
			->onlyMethods( [ 'install' ] )
			->getMock();

		$theme_upgrader_mock->expects( $this->never() )->method( 'install' );

		$site_settings_runner = $this->getMockBuilder( Site_Settings::class )
			->onlyMethods( [ 'get_theme_upgrader' ] )
			->getMock();
		$site_settings_runner->method( 'get_theme_upgrader' )->willReturn( $theme_upgrader_mock );

		$import->register( $site_settings_runner );

		// Act
		$result = $import->run();

		remove_filter( 'user_has_cap', $deny_install_themes );

		// Assert
		$this->assertCount( 1, $result['theme']['failed'] );
		$this->assertArrayNotHasKey( 'succeed', $result['theme'] );
	}

	public function test_run__import_plugins_skips_network_wide_plugin_for_site_admin() {
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Multisite not enabled' );
		}

		// Arrange
		$this->act_as_admin();
		update_site_option( 'menu_items', [ 'plugins' => '1' ] );

		$plugin_file = 'network-wide-sample/network-wide-sample.php';
		$plugin_path = WP_PLUGIN_DIR . '/' . $plugin_file;
		wp_mkdir_p( dirname( $plugin_path ) );
		file_put_contents( $plugin_path, "<?php\n/*\nPlugin Name: Network Wide Sample\nNetwork: true\n*/\n" );

		$this->mock_installed_plugins( [ $plugin_file => 'Network Wide Sample' ] );

		$plugins_manager_mock = $this->getMockBuilder( Plugins_Manager::class )
			->setMethods( [ 'install', 'activate' ] )
			->getMock();

		$plugins_manager_mock->expects( $this->never() )->method( 'install' );
		$plugins_manager_mock->expects( $this->never() )->method( 'activate' );

		$import = new Import( static::MOCK_KIT_ZIP_PATH, [
			'include' => [ 'plugins' ],
			'plugins' => [
				[
					'name' => 'Network Wide Sample',
					'plugin' => 'network-wide-sample/network-wide-sample',
					'version' => '1.0.0',
				],
			],
		] );
		$import->register( new Plugins( $plugins_manager_mock ) );

		try {
			// Act
			$result = $import->run();
		} finally {
			delete_site_option( 'menu_items' );
			unlink( $plugin_path );
			rmdir( dirname( $plugin_path ) );
		}

		// Assert
		$this->assertEmpty( $result['plugins'] );
		$this->assertEquals( [ 'Network Wide Sample' ], $result['plugins_skipped'] );
	}

	public function test_import_theme__does_not_activate_theme_not_enabled_for_site() {
		if ( ! is_multisite() ) {
			$this->markTestSkipped( 'Multisite not enabled' );
		}

		// Arrange
		$this->act_as_admin();

		$theme_slug = 'site-disabled-sample';
		$theme_path = get_theme_root() . '/' . $theme_slug;
		wp_mkdir_p( $theme_path );
		file_put_contents( $theme_path . '/style.css', "/*\nTheme Name: Site Disabled Sample\nVersion: 1.0.0\n*/\n" );
		file_put_contents( $theme_path . '/index.php', '<?php' );
		wp_clean_themes_cache();

		$site_settings_runner = $this->getMockBuilder( Site_Settings::class )
			->onlyMethods( [ 'activate_theme' ] )
			->getMock();
		$site_settings_runner->expects( $this->never() )->method( 'activate_theme' );

		try {
			// Act
			$result = $site_settings_runner->import_theme( [
				'site_settings' => [
					'theme' => [
						'slug' => $theme_slug,
						'name' => 'Site Disabled Sample',
						'version' => '1.0.0',
					],
				],
			] );
		} finally {
			unlink( $theme_path . '/style.css' );
			unlink( $theme_path . '/index.php' );
			rmdir( $theme_path );
			wp_clean_themes_cache();
		}

		// Assert
		$this->assertArrayHasKey( $theme_slug, $result['failed'] );
		$this->assertArrayNotHasKey( 'succeed', $result );
	}

	public function test_run__import_templates_will_be_empty_without_the_pro() {
		// Arrange
		$import_settings = [
			'include' => [ 'templates' ],
		];
		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Templates() );

		// Act
		$result = $import->run();

		// Assert
		$this->assertEmpty( $result );

		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEmpty( array_pop( $import_sessions_options )['runners'] );
	}

	public function test_run__import_taxonomies_without_register_custom_taxonomies() {
		// Arrange
		$import_settings = [
			'include' => [ 'content' ],
		];
		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Taxonomies() );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 1, $result );
		$this->assert_valid_taxonomies( $result );

		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( [ 'taxonomies' => [] ], array_pop( $import_sessions_options )['runners'] );

		// Test terms parent/child relationship.
		$expected_parent_category_id = $result['taxonomies']['post']['category'][0]['new_id'];

		$child_category_id = $result['taxonomies']['post']['category'][1]['new_id'];
		$child_category = get_term( $child_category_id );

		$this->assertEquals( $expected_parent_category_id, $child_category->parent );
	}

	public function test_run__import_taxonomies_with_register_custom_taxonomies() {
		// Arrange
		register_post_type( 'tests' );
		register_taxonomy( 'tests_tax', [ 'tests' ], [] );

		$import_settings = [
			'include' => [ 'content' ],
		];
		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Taxonomies() );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 1, $result );
		$this->assert_valid_taxonomies( $result );

		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( [ 'taxonomies' => [] ], array_pop( $import_sessions_options )['runners'] );

		// Cleanups
		unregister_taxonomy_for_object_type( 'tests_tax', 'tests' );
		unregister_post_type( 'tests' );
	}

	public function test_run__import_elementor_content_only() {
		// Arrange
		$this->act_as_admin();

		update_option( 'page_on_front', 0 );
		update_option( 'show_on_front', 'posts' );

		$import_settings = [
			'include' => [ 'content' ],
			'selectedCustomPostTypes' => [],
		];

		$zip_path = static::MOCK_KIT_ZIP_PATH;
		$import = new Import( $zip_path, $import_settings );
		$import->register( new Elementor_Content() );
		$manifest = $import->get_manifest();

		// Act
		$result = $import->run();

		// Assert
		$page_on_front = get_option( 'page_on_front' );
		$show_on_front = get_option( 'show_on_front' );

		$this->assertCount( 1, $result );
		$this->assertCount( 1, $result['content']['post']['succeed'] );
		$this->assertCount( 1, $result['content']['page']['succeed'] );

		$expected_runners = [
			'elementor-content' => [
				'page_on_front' => 0,
			],
		];
		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( $expected_runners, array_pop( $import_sessions_options )['runners'] );

		$this->assert_valid_elementor_content( $result, $manifest, $zip_path );

		$this->assertEquals( array_pop( $result['content']['page']['succeed'] ), $page_on_front );
		$this->assertEquals( 'page', $show_on_front );
	}

	public function test_run__import_wp_content_with_one_cpt_register_and_one_not() {
		// Arrange
		register_post_type( 'tests' );

		$import_settings = [
			'include' => [ 'content' ],
		];

		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Wp_Content() );

		// Act
		$result = $import->run();

		$this->assertCount( 1, $result );
		$this->assertCount( 1, $result['wp-content']['post']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['page']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['tests']['succeed'] );
		$this->assertCount( 4, $result['wp-content']['nav_menu_item']['succeed'] );
		$this->assertFalse( isset( $result['wp-content']['sectests'] ) );

		$expected_runners = [
			'wp-content' => [
				'custom_post_types' => [ 'tests', 'post' ],
			],
		];
		$import_sessions_options = get_option( Module::OPTION_KEY_ELEMENTOR_IMPORT_SESSIONS );
		$this->assertEquals( $expected_runners, array_pop( $import_sessions_options )['runners'] );

		unregister_post_type( 'tests' );
	}

	public function test_run__import_content_with_one_cpt_selected_and_one_not() {
		// Arrange
		register_post_type( 'tests' );
		register_post_type( 'sectests' );

		$import_settings = [
			'include' => [ 'content' ],
			'customization' => [
				'content' => [
					'customPostTypes' => [ 'post', 'tests' ],
				],
			],
		];

		$import = new Import( static::MOCK_KIT_ZIP_PATH, $import_settings );
		$import->register( new Elementor_Content() );
		$import->register( new Wp_Content() );

		// Act
		$result = $import->run();

		// Assert
		$this->assertCount( 1, $result['content']['post']['succeed'] );
		$this->assertCount( 1, $result['content']['page']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['post']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['page']['succeed'] );
		$this->assertCount( 1, $result['wp-content']['tests']['succeed'] );
		$this->assertCount( 6, $result['wp-content']['nav_menu_item']['succeed'] );
		$this->assertFalse( isset( $result['wp-content']['sectests'] ) );

		// Cleanup
		unregister_post_type( 'tests' );
		unregister_post_type( 'sectests' );
	}

	public function test_run__envato_kit() {
		// Arrange
		$import = new Import( __DIR__ . '/../mock/envato-kit.zip', [] );
		$import->register_default_runners();

		// Act
		$result = $import->run();

		// Assert
		$this->assertTrue( isset( $result['site-settings'] ) );
		$this->assertFalse( isset( $result['templates'] ) );
	}

	// Test the set default function. In this test we are also testing the import process by session ID.
	public function test_set_default__import_by_session() {
		// Arrange
		$extraction_result = Plugin::$instance->uploads_manager->extract_and_validate_zip( static::MOCK_KIT_ZIP_PATH, [ 'json', 'xml' ] );
		$session = $extraction_result['extraction_directory'];

		// Act
		$import = new Import( $session );

		// Assert
		$manifest = $import->get_manifest();
		$expected_settings_include = [ 'templates', 'plugins', 'content', 'settings' ];
		$expected_settings_referrer = 'local';
		$expected_settings_selected_custom_post_types = [ 'tests', 'sectests', 'post' ];
		$expected_settings_selected_override_conditions = [];
		$expected_settings_selected_plugins = $manifest['plugins'];

		$settings_include = $import->get_settings_include();
		$settings_referrer = $import->get_settings_referrer();
		$settings_selected_custom_post_types = $import->get_settings_selected_custom_post_types();
		$settings_selected_override_conditions = $import->get_settings_selected_override_conditions();
		$settings_selected_plugins = $import->get_settings_selected_plugins();

		$this->assertEquals( $expected_settings_include, $settings_include );
		$this->assertEquals( $expected_settings_referrer, $settings_referrer );
		$this->assertEqualSets( $expected_settings_selected_custom_post_types, $settings_selected_custom_post_types );
		$this->assertEquals( $expected_settings_selected_override_conditions, $settings_selected_override_conditions );
		$this->assertEquals( $expected_settings_selected_plugins, $settings_selected_plugins );
	}

	public function test_construct__importing_a_not_existing_session_throws_an_error() {
		// Arrange
		$elementor_tmp_directory = Plugin::$instance->uploads_manager->get_temp_dir();

		// Expect
		$this->expectExceptionMessage( 'Couldn’t execute the import process because the import session does not exist.' );

		// Act
		$import = new Import( $elementor_tmp_directory . 'session-not-exits', [] );
	}

	// Test if the kit-library adapter is running and performing correctly.
	public function test_get_manifest__kit_library() {
		$import_settings = [
			'referrer' => 'kit-library',
		];

		$import = new Import( __DIR__ . '/../mock/kit-library-manifest-only.zip', $import_settings );
		$manifest = $import->get_manifest();

		foreach ( $manifest['content']['page'] as $page ) {
			$this->assertFalse( $page['thumbnail'] );
		}

		foreach ( $manifest['templates'] as $template ) {
			$this->assertFalse( $template['thumbnail'] );
		}
	}

	public function test_init_import_session__get_kit_thumbnail_from_manifest() {
		$import_settings = [
			'referrer' => 'kit-library',
		];
		$import = new Import( __DIR__ . '/../mock/kit-library-manifest-with-thumbnail.zip', $import_settings );
		$import->init_import_session();

		$import_sessions = get_option( 'elementor_import_sessions' );
		$this->assertEquals( 'manifest-thumbnail', $import_sessions[ $import->get_session_id() ]['kit_thumbnail'] );
	}

	public function test_init_import_session__get_empty_kit_thumbnail() {
		$import_settings = [
			'referrer' => 'kit-library',
		];
		$import = new Import( __DIR__ . '/../mock/kit-library-manifest-only.zip', $import_settings );
		$import->init_import_session();

		$import_sessions = get_option( 'elementor_import_sessions' );
		$this->assertEquals( '', $import_sessions[ $import->get_session_id() ]['kit_thumbnail'] );
	}

	public function test_init_import_session__get_kit_thumbnail_from_api() {
		$import_settings = [
			'referrer' => 'kit-library',
			'id' => '123',
		];
		$cleanup = $this->mock_get_kit();
		$import = new Import( __DIR__ . '/../mock/kit-library-manifest-only.zip', $import_settings );
		$import->init_import_session();

		$import_sessions = get_option( 'elementor_import_sessions' );
		$this->assertEquals( 'api-thumbnail', $import_sessions[ $import->get_session_id() ]['kit_thumbnail'] );

		$cleanup();
	}

	public function test_init_import_session__get_kit_thumbnail_from_api_wp_error() {
		$import_settings = [
			'referrer' => 'kit-library',
			'id' => '123',
		];
		$cleanup = $this->mock_get_kit_wp_error();
		$import = new Import( __DIR__ . '/../mock/kit-library-manifest-only.zip', $import_settings );
		$import->init_import_session();

		$import_sessions = get_option( 'elementor_import_sessions' );
		$this->assertEquals( '', $import_sessions[ $import->get_session_id() ]['kit_thumbnail'] );

		$cleanup();
	}

	private function mock_get_kit() {
		$filter = function() {
			return [
				'headers' => [],
				'response' => [
					'code' => 200,
					'message' => 'OK',
				],
				'cookies' => [],
				'filename' => '',
				'body' => wp_json_encode( [
					'thumbnail' => 'api-thumbnail'
				] ),
			];
		};

		add_filter( 'pre_http_request',  $filter );

		return function() use( $filter ) {
			remove_filter( 'pre_http_request', $filter );
		};
	}

	private function mock_get_kit_wp_error() {
		$filter = function() {
			return [
				'body' => new \WP_Error( 500, 'No Response' ),
			];
		};

		add_filter( 'pre_http_request',  $filter );

		return function() use( $filter ) {
			remove_filter( 'pre_http_request', $filter );
		};
	}

	private function assert_valid_taxonomies( $result ) {
		$this->assertNotEmpty( $result['taxonomies'] );

		foreach ( $result['taxonomies'] as $post_type_taxonomies ) {
			foreach ( $post_type_taxonomies as $taxonomy_key => $imported_terms ) {
				foreach ( $imported_terms as $imported_term ) {
					$imported_term_id = $imported_term['new_id'];
					$imported_term_slug = $imported_term['new_slug'];

					$term = get_term( $imported_term_id );
					$this->assertTrue( $term->taxonomy === $taxonomy_key );
					$this->assertTrue( $term->slug === $imported_term_slug );
				}
			}
		}
	}

	private function recursive_unset( &$elements, $unwanted_key ) {
		foreach ( $elements as &$element ) {
			unset( $element[ $unwanted_key ] );
			$this->recursive_unset( $element['elements'], $unwanted_key );
		}
	}

	// Assertions for elementor content by testing if the post containing the "JSON" content.
	// The "JSON" is located in the content folder inside the kit.
	private function assert_valid_elementor_content( $result, $manifest, $zip_path) {
		$import_process_tmp_dir = Plugin::$instance->uploads_manager->extract_and_validate_zip( $zip_path )['extraction_directory'];

		foreach ( $manifest['content'] as $elementor_post_type => $elementor_posts ) {
			foreach ( $elementor_posts as $post_id => $post_settings ) {
				$expected_post_data = ImportExportCustomizationUtils::read_json_file( $import_process_tmp_dir . '/content/' . $elementor_post_type . '/' . $post_id );
				$expected_post_content = $expected_post_data['content'];

				$imported_post_id = $result['content'][ $elementor_post_type ]['succeed'][ $post_id ];
				$new_post = Plugin::$instance->documents->get( $imported_post_id, false );
				$post_content = $new_post->get_json_meta('_elementor_data');

				$this->recursive_unset( $post_content, 'isInner' );
				$this->recursive_unset( $expected_post_content, 'isInner' );

				$this->assertEquals( $expected_post_content, $post_content );
			}
		}

		// Cleanup
		Plugin::$instance->uploads_manager->remove_file_or_dir( $import_process_tmp_dir );
	}

	// Assertions for imported taxonomies and imported Elementor content by testing the terms of every Elementor post.
	private function assert_valid_terms_with_elementor_content( $result, $manifest ) {
		foreach ( $manifest['content'] as $elementor_post_type => $elementor_posts ) {
			foreach ( $elementor_posts as $post_id => $post_settings ) {
				$expected_post_terms = $manifest['content'][ $elementor_post_type ][ $post_id ]['terms'];
				$imported_post_id = $result['content'][ $elementor_post_type ]['succeed'][ $post_id ];

				foreach ( $expected_post_terms as $term ) {
					$post_terms = get_the_terms( $imported_post_id, $term['taxonomy'] );
					$this->assertEquals( $term['slug'], $post_terms[0]->slug );
				}
			}
		}
	}

	// Assertions for imported taxonomies and imported WP content by testing the terms of every WP post.
	private function assert_valid_terms_with_wp_content( $result ) {
		foreach ( $result['wp-content'] as $wp_post_type => $wp_posts ) {
			foreach ( $wp_posts['succeed'] as $new_post_id ) {
				if ( ! isset( $result['taxonomies'][ $wp_post_type ] ) ) {
					continue;
				}

				foreach ( $result['taxonomies'][ $wp_post_type ] as $taxonomy => $terms ) {
					$post_terms = get_the_terms( $new_post_id, $taxonomy );
					$this->assertNotEmpty( $post_terms );
				}
			}
		}
	}

	/**
	 * Assert that every key in the first array is also in the second array and has the same values.
	 *
	 * @param array $array
	 * @param array $array_with_extra_keys
	 *
	 * @return void
	 */
	private function assert_array_included_in_array( array $array, array $array_with_extra_keys ) {
		$array_with_extra_keys = $this->normalize_array( $array, $array_with_extra_keys );

		$this->assertSameSetsWithIndex( $array, $array_with_extra_keys );
	}

	/**
	 * Remove keys from the second array that are not in the first array.
	 *
	 * @param array $array
	 * @param array $array_with_extra_keys
	 *
	 * @return array
	 */
	private function normalize_array( array $array, array $array_with_extra_keys ): array {
		foreach ( $array_with_extra_keys as $key => $value ) {
			if ( ! isset( $array[ $key ] ) ) {
				unset( $array_with_extra_keys[ $key ] );
			} elseif ( is_array( $value ) ) {
				$array_with_extra_keys[ $key ] = $this->normalize_array( $array[ $key ], $value );
			}
		}

		return $array_with_extra_keys;
	}

	private function get_mock_site_settings(): array {
		// Site settings from ../mock/example-kit.zip

		return [
			"template" => "default",
			"system_colors" => [
				[
					"_id" => "primary",
					"title" => "Primary",
					"color" => "#6EC1E4",
				],
				[
					"_id" => "secondary",
					"title" => "Secondary",
					"color" => "#54595F",
				],
				[
					"_id" => "text",
					"title" => "Text",
					"color" => "#7A7A7A",
				],
				[
					"_id" => "accent",
					"title" => "Accent",
					"color" => "#61CE70",
				],
			],
			"custom_colors" => [
				[
					"_id" => "1d3dc5d",
					"title" => "test",
					"color" => "#FFFFFF",
				],
			],
			"system_typography" => [
				[
					"_id" => "primary",
					"title" => "Primary",
					"typography_typography" => "custom",
					"typography_font_family" => "Roboto",
					"typography_font_weight" => "600",
				],
				[
					"_id" => "secondary",
					"title" => "Secondary",
					"typography_typography" => "custom",
					"typography_font_family" => "Roboto Slab",
					"typography_font_weight" => "400",
				],
				[
					"_id" => "text",
					"title" => "Text",
					"typography_typography" => "custom",
					"typography_font_family" => "Roboto",
					"typography_font_weight" => "400",
				],
				[
					"_id" => "accent",
					"title" => "Accent",
					"typography_typography" => "custom",
					"typography_font_family" => "Roboto",
					"typography_font_weight" => "500",
				],
			],
			"custom_typography" => [
				[
					"_id" => "e993289",
					"title" => "test",
					"typography_typography" => "custom",
					"typography_font_family" => "Arial",
				],
			],
			"default_generic_fonts" => "Sans-serif",
			"page_title_selector" => "h1.entry-title",
			"hello_footer_copyright_text" => "All rights reserved",
			"activeItemIndex" => 1,
			"viewport_md" => 768,
			"viewport_lg" => 1025,
		];
	}

	/**
	 * Get site settings from active kit.
	 *
	 * @return array
	 */
	private function get_site_settings(): array {
		$kit_id = Plugin::$instance->kits_manager->get_active_id();
		$kit = Plugin::$instance->documents->get( $kit_id, false );

		if ( ! $kit ) {
			return [];
		}

		$site_settings = $kit->get_settings();

		if (! $site_settings) {
			return [];
		}

		return $site_settings;
	}
}
