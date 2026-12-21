<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\EditorOne;

use Elementor\App\Modules\KitLibrary\Module as KitLibraryModule;
use Elementor\Modules\Agents\Module as Agents_Module;
use Elementor\Modules\EditorOne\Classes\Menu_Data_Provider;
use Elementor\Modules\Mcp\Module as Mcp_Module;
use Elementor\Plugin;
use Elementor\TemplateLibrary\Source_Local;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Menu_Config_Snapshot extends Elementor_Test_Base {

	private const SNAPSHOT_FILE = __DIR__ . '/snapshots/menu-config-snapshot.json';

	private $original_server_request_uri;

	public function setUp(): void {
		parent::setUp();

		$this->reset_menu_data_provider();
		$this->simulate_admin_context();
		$this->set_request_uri();
		$this->exclude_hidden_experiment_menu_items();
	}

	public function tearDown(): void {
		parent::tearDown();

		$this->reset_menu_data_provider();
		$this->restore_screen_context();
		$this->restore_request_uri();
		$this->restore_hidden_experiment_menu_items();
	}

	/**
	 * Agent Ready ships an Editor One menu item, but the experiment is
	 * `'hidden' => true` and inactive by default in production. The test
	 * bootstrap force-activates every mutable experiment, so the real
	 * Agents module registers the item for the whole PHPUnit process. Excluding
	 * the slug here keeps this snapshot describing the default (all hidden
	 * experiments off) menu. When Agent Ready goes live, remove this exclusion
	 * and regenerate the snapshot instead.
	 */
	private function exclude_hidden_experiment_menu_items(): void {
		add_filter( 'elementor/editor-one/menu/excluded_level3_slugs', [ $this, 'exclude_agents_ready_slug' ] );
	}

	private function restore_hidden_experiment_menu_items(): void {
		remove_filter( 'elementor/editor-one/menu/excluded_level3_slugs', [ $this, 'exclude_agents_ready_slug' ] );
	}

	public function exclude_agents_ready_slug( array $excluded_slugs ): array {
		$excluded_slugs[] = Agents_Module::PAGE_ID;
		$excluded_slugs[] = Agents_Module::AGENT_ACCESS_PAGE_ID;

		return $excluded_slugs;
	}

	public function test_menu_config__matches_expected_snapshot_via_action() {
		$this->act_as_admin();
		$menu_data_provider = Menu_Data_Provider::instance();

		do_action( 'elementor/editor-one/menu/register', $menu_data_provider );
		$this->trigger_admin_only_registrations( $menu_data_provider );

		$actual_config = $this->normalize_config( [
			'editorFlyout' => $menu_data_provider->get_third_level_data(
				Menu_Data_Provider::THIRD_LEVEL_EDITOR_FLYOUT
			),
			'level4Flyouts' => $menu_data_provider->get_level4_flyout_data(),
		] );

		if ( ! file_exists( self::SNAPSHOT_FILE ) ) {
			$this->save_snapshot( $actual_config );
			$this->markTestSkipped( 'Snapshot created. Run test again to verify.' );
		}

		$expected_config = $this->load_snapshot();

		if ( ! Mcp_Module::is_active() ) {
			$expected_config = $this->without_mcp_menu_item( $expected_config );
		}

		$this->assertConfigEqualsIgnoringPostIds( $expected_config, $actual_config );
	}

	private function without_mcp_menu_item( array $config ): array {
		if ( ! isset( $config['editorFlyout']['items'] ) || ! is_array( $config['editorFlyout']['items'] ) ) {
			return $config;
		}

		$config['editorFlyout']['items'] = array_values( array_filter(
			$config['editorFlyout']['items'],
			static fn( $item ) => ( $item['slug'] ?? '' ) !== 'elementor-mcp'
		) );

		return $config;
	}


	private function simulate_admin_context(): void {
		if ( ! class_exists( 'WP_Screen' ) ) {
			require_once ABSPATH . 'wp-admin/includes/class-wp-screen.php';
			require_once ABSPATH . 'wp-admin/includes/screen.php';
		}
		set_current_screen( 'dashboard' );
	}

	private function restore_screen_context(): void {
		$GLOBALS['current_screen'] = null;
	}

	private function trigger_admin_only_registrations( Menu_Data_Provider $menu_data_provider ): void {
		$this->call_source_local_registration( $menu_data_provider );
		$this->call_kit_library_registration( $menu_data_provider );
	}

	private function call_source_local_registration( Menu_Data_Provider $menu_data_provider ): void {
		$source_local = Plugin::instance()->templates_manager->get_source( 'local' );
		if ( ! $source_local instanceof Source_Local ) {
			return;
		}

		$reflection = new \ReflectionClass( $source_local );
		$method = $reflection->getMethod( 'register_editor_one_menu' );
		$method->setAccessible( true );
		$method->invoke( $source_local, $menu_data_provider );
	}

	private function call_kit_library_registration( Menu_Data_Provider $menu_data_provider ): void {
		$kit_library = Plugin::instance()->app->get_component( 'kit-library' );

		if ( $kit_library instanceof KitLibraryModule ) {
			$reflection = new \ReflectionClass( $kit_library );
			$method = $reflection->getMethod( 'register_editor_one_menu' );
			$method->setAccessible( true );
			$method->invoke( $kit_library, $menu_data_provider );
			return;
		}

		$kit_library_module = new KitLibraryModule();
		$reflection = new \ReflectionClass( $kit_library_module );
		$method = $reflection->getMethod( 'register_editor_one_menu' );
		$method->setAccessible( true );
		$method->invoke( $kit_library_module, $menu_data_provider );
	}

	private function normalize_config( array $config ): array {
		if ( isset( $config['editorFlyout']['items'] ) ) {
			foreach ( $config['editorFlyout']['items'] as &$item ) {
				if ( isset( $item['url'] ) ) {
					$item['url'] = $this->normalize_url( $item['url'] );
				}
				if ( isset( $item['slug'] ) ) {
					$item['slug'] = $this->normalize_url( $item['slug'] );
				}
			}
		}

		if ( isset( $config['level4Flyouts'] ) ) {
			foreach ( $config['level4Flyouts'] as &$group ) {
				if ( isset( $group['items'] ) ) {
					foreach ( $group['items'] as &$item ) {
						if ( isset( $item['url'] ) ) {
							$item['url'] = $this->normalize_url( $item['url'] );
						}
						if ( isset( $item['slug'] ) ) {
							$item['slug'] = $this->normalize_url( $item['slug'] );
						}
					}
				}
			}
		}

		return $config;
	}

	private function normalize_url( string $url ): string {
		$parsed = wp_parse_url( $url );
		$path = $parsed['path'] ?? '';

		if ( isset( $parsed['query'] ) ) {
			parse_str( $parsed['query'], $query_params );

			unset( $query_params['ver'] );

			if ( isset( $query_params['return_to'] ) && '' === $query_params['return_to'] ) {
				unset( $query_params['return_to'] );
			}
			if ( ! empty( $query_params ) ) {
				$path .= '?' . http_build_query( $query_params );
			}
		}

		if ( isset( $parsed['fragment'] ) ) {
			$path .= '#' . $parsed['fragment'];
		}

		return $path;
	}

	private function load_snapshot(): array {
		$json = file_get_contents( self::SNAPSHOT_FILE );
		return json_decode( $json, true );
	}

	private function save_snapshot( array $config ): void {
		$json = json_encode( $config, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );
		file_put_contents( self::SNAPSHOT_FILE, $json );
	}

	private function reset_menu_data_provider(): void {
		$reflection = new \ReflectionClass( Menu_Data_Provider::class );
		$instance_property = $reflection->getProperty( 'instance' );
		$instance_property->setAccessible( true );
		$instance_property->setValue( null, null );
	}

	private function set_request_uri(): void {
		if ( isset( $_SERVER['REQUEST_URI'] ) ) {
			$this->original_server_request_uri = $_SERVER['REQUEST_URI'];
		}

		$_SERVER['REQUEST_URI'] = '/wp-admin/admin.php?page=elementor';
	}

	private function restore_request_uri(): void {
		if ( null === $this->original_server_request_uri ) {
			unset( $_SERVER['REQUEST_URI'] );
		} else {
			$_SERVER['REQUEST_URI'] = $this->original_server_request_uri;
		}
	}

	private function assertConfigEqualsIgnoringPostIds( array $expected, array $actual, string $path = '' ): void {
		$expected_normalized = $this->replace_post_ids_in_config( $expected );
		$actual_normalized = $this->replace_post_ids_in_config( $actual );
		$this->assertEquals( $expected_normalized, $actual_normalized );
	}

	private function replace_post_ids_in_config( $data ) {
		if ( is_array( $data ) ) {
			$result = [];
			foreach ( $data as $key => $value ) {
				$result[ $key ] = $this->replace_post_ids_in_config( $value );
			}
			return $result;
		} elseif ( is_string( $data ) ) {
			$replaced = preg_replace( '/post=(\d+)/', 'post={POST_ID}', $data );
			$replaced = preg_replace( '/post%3D(\d+)/', 'post%3D{POST_ID}', $replaced );
			return $replaced;
		}
		return $data;
	}
}
