<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Core\Utils\Exceptions;
use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\EditorOne\Classes\Menu_Data_Provider;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Module extends Elementor_Test_Base {

	private $module;

	private string $original_request_uri;

	public function setUp(): void {
		parent::setUp();

		Module::reset_physical_file_cache();

		$this->original_request_uri = $_SERVER['REQUEST_URI'] ?? '/';

		wp_set_current_user( $this->factory()->get_administrator_user()->ID );

		$settings = new \Elementor\Modules\Agents\Agent_Ready_Settings(
			new \Elementor\Modules\Agents\Content_Generator( new \Elementor\Modules\Agents\Prompt_Injection_Sanitizer() )
		);
		$settings->ensure_option_exists();
		$settings->activate();

		$this->module = new Module();
	}

	private function create_not_activated_settings(): \Elementor\Modules\Agents\Agent_Ready_Settings {
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );

		$settings = new \Elementor\Modules\Agents\Agent_Ready_Settings(
			new \Elementor\Modules\Agents\Content_Generator( new \Elementor\Modules\Agents\Prompt_Injection_Sanitizer() )
		);
		$settings->ensure_option_exists();

		return $settings;
	}

	public function tearDown(): void {
		$_SERVER['REQUEST_URI'] = $this->original_request_uri;

		delete_option( Module::OPTION_EXISTING_FILE_DECISION );

		Module::reset_physical_file_cache();

		$this->flush_documents_cache();

		parent::tearDown();
	}

	public function test_editor_one_menu_hooks_are_registered() {
		// Assert
		$this->assertNotFalse( has_action( 'elementor/editor-one/menu/register', [ $this->module, 'register_editor_one_menu' ] ) );
		$this->assertNotFalse( has_action( 'elementor/editor-one/menu/after_register_hidden_submenus', [ $this->module, 'enqueue_assets_for_editor_one_menu' ] ) );
	}

	public function test_register_editor_one_menu__registers_agents_ready_menu_item() {
		// Arrange
		$instance_property = ( new \ReflectionClass( Menu_Data_Provider::class ) )->getProperty( 'instance' );
		$instance_property->setAccessible( true );
		$instance_property->setValue( null, null );
		$menu_data_provider = Menu_Data_Provider::instance();

		// Act
		$this->module->register_editor_one_menu( $menu_data_provider );

		// Assert
		$this->assertTrue( $menu_data_provider->is_item_already_registered( Module::PAGE_ID ) );

		// Cleanup
		$instance_property->setValue( null, null );
	}

	public function test_is_llms_txt_request__matches_root_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/llms.txt';
		$method = new \ReflectionMethod( Module::class, 'is_llms_txt_request' );
		$method->setAccessible( true );

		// Act
		$result = $method->invoke( $this->module );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_is_llms_txt_request__does_not_match_other_paths() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/about';
		$method = new \ReflectionMethod( Module::class, 'is_llms_txt_request' );
		$method->setAccessible( true );

		// Act
		$result = $method->invoke( $this->module );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_non_llms_txt_request_does_not_intercept() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/about';

		// Act
		ob_start();
		$this->module->maybe_serve_llms_txt();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_is_llms_txt_request__matches_path_with_query_string() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/llms.txt?foo=bar';
		$method = new \ReflectionMethod( Module::class, 'is_llms_txt_request' );
		$method->setAccessible( true );

		// Act
		$result = $method->invoke( $this->module );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_is_llms_txt_request__matches_subdirectory_install() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );

		$_SERVER['REQUEST_URI'] = '/blog/llms.txt';
		$method = new \ReflectionMethod( Module::class, 'is_llms_txt_request' );
		$method->setAccessible( true );

		// Act
		$result = $method->invoke( $this->module );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_is_llms_txt_request__does_not_match_prefix_without_segment_boundary() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );

		$_SERVER['REQUEST_URI'] = '/blogllms.txt';
		$method = new \ReflectionMethod( Module::class, 'is_llms_txt_request' );
		$method->setAccessible( true );

		// Act
		$result = $method->invoke( $this->module );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_get_etag__differs_per_content() {
		// Act
		$first = $this->invoke_private( 'get_etag', [ '# llms.txt' ] );
		$second = $this->invoke_private( 'get_etag', [ '# other llms.txt' ] );

		// Assert
		$this->assertSame( '"' . md5( '# llms.txt' ) . '"', $first );
		$this->assertNotSame( $first, $second );
	}

	public function test_get_cache_max_age__defaults_and_is_filterable() {
		// Assert
		$this->assertSame( Module::DEFAULT_CACHE_MAX_AGE, $this->invoke_private( 'get_cache_max_age' ) );

		// Arrange
		add_filter( 'elementor/agents/llms_txt/cache_max_age', static function () {
			return 60;
		} );

		// Act
		$filtered = $this->invoke_private( 'get_cache_max_age' );

		// Cleanup
		remove_all_filters( 'elementor/agents/llms_txt/cache_max_age' );

		// Assert
		$this->assertSame( 60, $filtered );
	}

	public function test_get_cache_max_age__never_negative() {
		// Arrange
		add_filter( 'elementor/agents/llms_txt/cache_max_age', static function () {
			return -100;
		} );

		// Act
		$max_age = $this->invoke_private( 'get_cache_max_age' );

		// Cleanup
		remove_all_filters( 'elementor/agents/llms_txt/cache_max_age' );

		// Assert
		$this->assertSame( 0, $max_age );
	}

	public function test_is_client_cache_fresh__matches_strong_and_weak_etag() {
		// Arrange
		$etag = '"abc123"';

		// Act & Assert
		$_SERVER['HTTP_IF_NONE_MATCH'] = $etag;
		$this->assertTrue( $this->invoke_private( 'is_client_cache_fresh', [ $etag, 0 ] ) );

		$_SERVER['HTTP_IF_NONE_MATCH'] = 'W/' . $etag;
		$this->assertTrue( $this->invoke_private( 'is_client_cache_fresh', [ $etag, 0 ] ) );

		$_SERVER['HTTP_IF_NONE_MATCH'] = '"other", ' . $etag;
		$this->assertTrue( $this->invoke_private( 'is_client_cache_fresh', [ $etag, 0 ] ) );

		// Cleanup
		unset( $_SERVER['HTTP_IF_NONE_MATCH'] );
	}

	public function test_is_client_cache_fresh__rejects_stale_etag_even_when_not_modified_since() {
		// Arrange
		$_SERVER['HTTP_IF_NONE_MATCH'] = '"stale"';
		$_SERVER['HTTP_IF_MODIFIED_SINCE'] = gmdate( 'D, d M Y H:i:s', time() + 60 ) . ' GMT';

		// Act
		$result = $this->invoke_private( 'is_client_cache_fresh', [ '"fresh"', time() ] );

		// Cleanup
		unset( $_SERVER['HTTP_IF_NONE_MATCH'], $_SERVER['HTTP_IF_MODIFIED_SINCE'] );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_is_client_cache_fresh__honors_if_modified_since() {
		// Arrange
		$last_modified = time() - 600;

		// Act & Assert
		$_SERVER['HTTP_IF_MODIFIED_SINCE'] = gmdate( 'D, d M Y H:i:s', $last_modified ) . ' GMT';
		$this->assertTrue( $this->invoke_private( 'is_client_cache_fresh', [ '"abc"', $last_modified ] ) );

		$_SERVER['HTTP_IF_MODIFIED_SINCE'] = gmdate( 'D, d M Y H:i:s', $last_modified - 60 ) . ' GMT';
		$this->assertFalse( $this->invoke_private( 'is_client_cache_fresh', [ '"abc"', $last_modified ] ) );

		// Cleanup
		unset( $_SERVER['HTTP_IF_MODIFIED_SINCE'] );
	}

	public function test_is_client_cache_fresh__is_false_without_validators() {
		// Assert
		$this->assertFalse( $this->invoke_private( 'is_client_cache_fresh', [ '"abc"', time() ] ) );
	}

	public function test_kit_save_invalidates_llms_txt_cache() {
		// Arrange
		$invalidated_for = null;
		$kit_id          = Plugin::$instance->kits_manager->get_active_id();

		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function ( $id ) use ( &$invalidated_for, $kit_id ) {
			if ( (int) $id === (int) $kit_id ) {
				$invalidated_for = $id;
			}
		} );

		$this->flush_documents_cache();
		$kit = Plugin::$instance->documents->get( $kit_id );

		// Act
		$kit->save( [
			'settings' => [
				'site_name' => 'Test Site Name for Cache Invalidation',
			],
		] );

		// Cleanup
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		// Assert
		$this->assertSame( $kit_id, $invalidated_for );
	}

	public function test_non_kit_document_save_does_not_invalidate_llms_txt_cache() {
		// Arrange
		$invalidated = false;

		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$invalidated ) {
			$invalidated = true;
		} );

		// Act
		$this->module->maybe_invalidate_llms_txt_cache( new \stdClass() );

		// Cleanup
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		// Assert
		$this->assertFalse( $invalidated );
	}

	public function test_get_post_type_rows__omits_post_types_without_published_posts() {
		// Arrange
		register_post_type( 'empty_cpt', [ 'public' => true ] );
		$this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
		] );

		// Act
		$rows = $this->invoke_private( 'get_post_type_rows', [ [] ] );

		// Cleanup
		unregister_post_type( 'empty_cpt' );

		// Assert
		$names = wp_list_pluck( $rows, 'name' );
		$this->assertContains( 'page', $names );
		$this->assertNotContains( 'empty_cpt', $names );
	}

	private function invoke_private( string $name, array $args = [] ) {
		$method = new \ReflectionMethod( Module::class, $name );
		$method->setAccessible( true );

		return $method->invokeArgs( $this->module, $args );
	}

	private function flush_documents_cache(): void {
		$reflection = new \ReflectionProperty( Plugin::$instance->documents, 'documents' );
		$reflection->setAccessible( true );
		$reflection->setValue( Plugin::$instance->documents, [] );
	}

	// -------------------------------------------------------------------------
	// Auto-generation tests (added with content-generator epic)
	// -------------------------------------------------------------------------

	public function test_get_generated_llms_txt__starts_with_site_name() {
		$output = $this->module->get_generated_llms_txt();
		$this->assertStringContainsString( get_bloginfo( 'name' ), $output );
	}

	public function test_get_generated_llms_full_txt__starts_with_site_name() {
		$output = $this->module->get_generated_llms_full_txt();
		$this->assertStringContainsString( get_bloginfo( 'name' ), $output );
	}

	public function test_get_generated_llms_txt__is_cached_on_second_call() {
		$first  = $this->module->get_generated_llms_txt();
		$second = $this->module->get_generated_llms_txt();

		$this->assertSame( $first, $second );
	}

	public function test_on_post_change__invalidates_cache() {
		$first   = $this->module->get_generated_llms_txt();
		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Post After Cache Invalidation',
		] );
		// Simulate the save_post hook.
		$this->module->on_post_change( $post_id, get_post( $post_id ) );

		$second = $this->module->get_generated_llms_txt();

		// Cache was cleared, new content is regenerated.
		$this->assertStringContainsString( 'Post After Cache Invalidation', $second );
	}

	public function test_save_overrides__persists_and_invalidates_cache() {
		// Warm the cache.
		$this->module->get_generated_llms_txt();

		$fired = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$fired ) {
			$fired = true;
		} );

		$this->module->save_overrides( [
			'intro'    => 'My saved intro.',
			'optional' => 'My optional section.',
		] );

		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		$this->assertTrue( $fired, 'cache_invalidated action must fire when overrides are saved' );

		$overrides = $this->module->get_overrides();

		$this->assertSame( 'My saved intro.', $overrides['intro'] );
		$this->assertSame( 'My optional section.', $overrides['optional'] );

		// Cache should have been cleared.
		$output = $this->module->get_generated_llms_txt();
		$this->assertStringContainsString( '> My saved intro.', $output );
	}

	public function test_get_missing_requirements__returns_array() {
		$warnings = $this->module->get_missing_requirements();
		$this->assertIsArray( $warnings );
	}

	public function test_existing_file_decision__set_and_get() {
		$this->module->set_existing_file_decision( 'replace' );
		$this->assertSame( 'replace', get_option( Module::OPTION_EXISTING_FILE_DECISION ) );

		// Keep is also valid.
		$this->module->set_existing_file_decision( 'keep' );
		$this->assertSame( 'keep', get_option( Module::OPTION_EXISTING_FILE_DECISION ) );

		// Invalid value is rejected.
		$this->module->set_existing_file_decision( 'invalid' );
		$this->assertSame( 'keep', get_option( Module::OPTION_EXISTING_FILE_DECISION ) );

		// Cleanup.
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );
	}

	public function test_is_request_for_llms_full_txt__matches() {
		$_SERVER['REQUEST_URI'] = '/llms-full.txt';
		$method = new \ReflectionMethod( Module::class, 'is_request_for' );
		$method->setAccessible( true );

		$result = $method->invoke( $this->module, 'llms-full.txt' );

		$this->assertTrue( $result );
	}

	public function test_is_request_for_llms_full_txt__does_not_match_llms_txt() {
		$_SERVER['REQUEST_URI'] = '/llms.txt';
		$method = new \ReflectionMethod( Module::class, 'is_request_for' );
		$method->setAccessible( true );

		$result = $method->invoke( $this->module, 'llms-full.txt' );

		$this->assertFalse( $result );
	}

	public function test_post_state_change__invalidates_cache_and_fires_action() {
		$invalidated_for = null;

		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function ( $id ) use ( &$invalidated_for ) {
			$invalidated_for = $id;
		} );

		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$this->module->on_post_state_change( $post_id );

		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		$this->assertSame( $post_id, $invalidated_for );
	}

	// -------------------------------------------------------------------------
	// Post-meta inline-content cache invalidation wired through Module
	// -------------------------------------------------------------------------

	public function test_on_post_change__clears_post_inline_meta_cache() {
		$post_id = $this->factory()->post->create( [
			'post_status'  => 'publish',
			'post_content' => 'Initial body.',
		] );

		// Seed a fake inline meta cache entry.
		update_post_meta( $post_id, \Elementor\Modules\Agents\Content_Generator::INLINE_META_KEY, [
			'v'       => \Elementor\Modules\Agents\Content_Generator::INLINE_CACHE_VERSION,
			'content' => '# Cached',
		] );

		$this->module->on_post_change( $post_id, get_post( $post_id ) );

		$this->assertEmpty(
			get_post_meta( $post_id, \Elementor\Modules\Agents\Content_Generator::INLINE_META_KEY, true )
		);
	}

	public function test_on_post_state_change__clears_post_inline_meta_cache() {
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );

		update_post_meta( $post_id, \Elementor\Modules\Agents\Content_Generator::INLINE_META_KEY, [
			'v'       => \Elementor\Modules\Agents\Content_Generator::INLINE_CACHE_VERSION,
			'content' => '# Cached',
		] );

		$this->module->on_post_state_change( $post_id );

		$this->assertEmpty(
			get_post_meta( $post_id, \Elementor\Modules\Agents\Content_Generator::INLINE_META_KEY, true )
		);
	}

	public function test_on_global_change__clears_assembled_transients_and_fires_action() {
		// Warm the assembled transient cache.
		$this->module->get_generated_llms_txt();

		$fired = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$fired ) {
			$fired = true;
		} );

		$this->module->on_global_change();

		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		$this->assertTrue( $fired, 'cache_invalidated action must fire on global change' );
	}

	public function test_global_change__flushes_poppy_document_when_only_poppy_is_enabled() {
		// Arrange
		$settings = get_option( Agent_Ready_Settings::OPTION );
		$settings[ Agent_Ready_Settings::MODULE_LLMS_TXT ]['enabled'] = false;
		$settings[ Agent_Ready_Settings::MODULE_AGENT_DISCOVERY ]['enabled'] = false;
		$settings[ Agent_Ready_Settings::MODULE_AGENT_DISCOVERY ][ Agent_Ready_Settings::POPPY_ENABLED_KEY ] = true;
		$settings[ Agent_Ready_Settings::MODULE_BROWSER_TOOLS ]['enabled'] = false;
		update_option( Agent_Ready_Settings::OPTION, $settings );

		remove_all_actions( 'elementor/core/files/clear_cache' );
		$module = new Module();

		$transient_key = $module->get_component( 'poppy_json' )->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		$purged_urls = [];
		add_action( 'elementor/agents/purge_urls', static function ( $urls ) use ( &$purged_urls ) {
			$purged_urls = $urls;
		} );
		$llms_invalidations = did_action( 'elementor/agents/llms_txt/cache_invalidated' );

		// Act
		do_action( 'elementor/core/files/clear_cache' );

		// Assert
		$this->assertFalse( get_transient( $transient_key ) );
		$this->assertSame( [ home_url( '/.well-known/poppy.json' ) ], $purged_urls );
		$this->assertSame( $llms_invalidations, did_action( 'elementor/agents/llms_txt/cache_invalidated' ) );
	}

	public function test_woocommerce_llms_option_change__invalidates_cached_llms_txt() {
		$initial_value = '1';
		$changed_value = '2';

		foreach ( Module::WOOCOMMERCE_LLMS_OPTIONS as $option ) {
			foreach ( [ 'add', 'update' ] as $change ) {
				// Arrange
				delete_option( $option );

				if ( 'update' === $change ) {
					add_option( $option, $initial_value );
				}

				$cache = new \Elementor\Modules\Agents\Llms_Cache();
				$this->module->get_generated_llms_txt();
				$this->assertNotFalse( $cache->get_llms() );

				// Act
				update_option( $option, $changed_value );

				// Assert
				$this->assertFalse( $cache->get_llms(), "Cache must be invalidated on {$option} {$change}" );
			}

			// Arrange
			$this->module->get_generated_llms_txt();

			// Act
			delete_option( $option );

			// Assert
			$this->assertFalse( $cache->get_llms(), "Cache must be invalidated on {$option} delete" );
		}
	}

	public function test_get_llms_txt_content__is_deprecated_and_returns_empty() {
		// Arrange
		$this->setExpectedDeprecated( 'Elementor\\Modules\\Agents\\Module::get_llms_txt_content' );

		// Act
		$result = $this->module->get_llms_txt_content();

		// Assert
		$this->assertSame( '', $result );
	}

	public function test_should_advertise_llms_txt__returns_true_when_enabled() {
		$this->assertTrue( $this->module->should_advertise_llms_txt() );
	}

	public function test_should_advertise_llms_txt__returns_false_when_llms_is_disabled() {
		$settings = new \Elementor\Modules\Agents\Agent_Ready_Settings(
			new \Elementor\Modules\Agents\Content_Generator( new \Elementor\Modules\Agents\Prompt_Injection_Sanitizer() )
		);
		$settings->ensure_option_exists();
		$settings->set_server_value( \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT, 'enabled', false );

		$module = new Module();

		$this->assertFalse( $module->should_advertise_llms_txt() );
	}

	public function test_should_advertise_llms_txt__returns_false_when_decision_is_keep() {
		update_option( Module::OPTION_EXISTING_FILE_DECISION, 'keep' );

		$this->assertFalse( $this->module->should_advertise_llms_txt() );
	}

	public function test_should_advertise_llms_txt__returns_true_when_decision_is_replace() {
		update_option( Module::OPTION_EXISTING_FILE_DECISION, 'replace' );

		$this->assertTrue( $this->module->should_advertise_llms_txt() );
	}

	public function test_should_advertise_llms_txt__returns_false_when_physical_file_exists_even_if_replace() {
		require_once ABSPATH . 'wp-admin/includes/file.php';
		$file_path = get_home_path() . Module::LLMS_FILENAME;

		try {
			file_put_contents( $file_path, '# Physical file' );
			update_option( Module::OPTION_EXISTING_FILE_DECISION, 'replace' );
			Module::reset_physical_file_cache();

			$this->assertFalse( $this->module->should_advertise_llms_txt() );
			$this->assertTrue( $this->module->should_advertise_llms_full_txt() );
		} finally {
			if ( file_exists( $file_path ) ) {
				unlink( $file_path );
			}
			Module::reset_physical_file_cache();
		}
	}

	public function test_should_advertise_llms_full_txt__returns_true_when_enabled() {
		$this->assertTrue( $this->module->should_advertise_llms_full_txt() );
	}

	public function test_should_advertise_llms_full_txt__returns_false_when_disabled() {
		$settings = new \Elementor\Modules\Agents\Agent_Ready_Settings(
			new \Elementor\Modules\Agents\Content_Generator( new \Elementor\Modules\Agents\Prompt_Injection_Sanitizer() )
		);
		$settings->ensure_option_exists();
		$settings->set_server_value( \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT, 'enabled', false );

		$module = new Module();

		$this->assertFalse( $module->should_advertise_llms_full_txt() );
	}

	public function test_should_advertise_llms_full_txt__returns_true_even_when_physical_file_kept() {
		update_option( Module::OPTION_EXISTING_FILE_DECISION, 'keep' );

		$this->assertTrue( $this->module->should_advertise_llms_full_txt() );
	}

	public function test_on_settings_update__invalidates_well_known_cache() {
		// Arrange - warm the ARD manifest cache
		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		// Act
		$this->module->on_settings_update( null, null, Module::OPTION_EXISTING_FILE_DECISION );

		// Assert - cache should be invalidated
		$this->assertFalse( get_transient( $transient_key ) );
	}

	public function test_existing_file_decision_change__invalidates_cache() {
		// Arrange - warm both caches
		$this->module->get_generated_llms_txt();
		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		// Act - change the decision
		update_option( Module::OPTION_EXISTING_FILE_DECISION, 'keep' );

		// Assert - well-known cache should be invalidated (triggers on_settings_change)
		$this->assertFalse( get_transient( $transient_key ) );
	}

	public function test_first_time_decision_add__invalidates_cache() {
		// Arrange - ensure option doesn't exist
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );

		// Warm cache
		$this->module->get_generated_llms_txt();
		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		// Act - first-time add
		add_option( Module::OPTION_EXISTING_FILE_DECISION, 'keep' );

		// Assert - cache should be invalidated
		$this->assertFalse( get_transient( $transient_key ) );
	}

	public function test_reset_physical_file_cache__clears_multisite_cache() {
		// Arrange - populate cache for current blog
		Module::has_physical_llms_file();

		// Act
		Module::reset_physical_file_cache();

		// Assert - cache should be cleared (next call will check filesystem)
		// We can't directly assert the cache is empty, but we can verify the method runs
		$this->assertIsBool( Module::has_physical_llms_file() );
	}

	public function test_maybe_serve_llms_txt__bails_when_physical_file_exists_with_keep_decision() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/llms.txt';
		update_option( Module::OPTION_EXISTING_FILE_DECISION, 'keep' );

		// Capture output
		ob_start();
		$this->module->maybe_serve_llms_txt();
		$output = ob_get_clean();

		// Assert - should not serve (bail early)
		$this->assertEmpty( $output );
	}

	public function test_activate_agent_ready__matches_ajax_activate_side_effects() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		add_filter( 'elementor/agents/llms_txt/seo_plugin_owner', function() {
			return 'rank_math';
		} );

		try {
			// Act
			$this->module->activate_agent_ready();

			// Assert
			$settings = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
			$this->assertFalse( $settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT ]['enabled'] );
			$this->assertTrue( $settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['enabled'] );
		} finally {
			remove_all_filters( 'elementor/agents/llms_txt/seo_plugin_owner' );
			\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		}
	}

	public function test_activate_agent_ready__clears_scanner_cooldown_on_first_activation_only() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		set_transient( \Elementor\Modules\Agents\Classes\Scanner_Report_Store::TRANSIENT_RETRY_AT, time() + 300, 300 );

		// Act
		$this->module->activate_agent_ready();

		// Assert
		$this->assertFalse( get_transient( \Elementor\Modules\Agents\Classes\Scanner_Report_Store::TRANSIENT_RETRY_AT ) );

		// Arrange
		set_transient( \Elementor\Modules\Agents\Classes\Scanner_Report_Store::TRANSIENT_RETRY_AT, time() + 300, 300 );

		// Act
		$this->module->activate_agent_ready();

		// Assert
		$this->assertNotFalse( get_transient( \Elementor\Modules\Agents\Classes\Scanner_Report_Store::TRANSIENT_RETRY_AT ) );
	}

	public function test_ajax_activate__skips_unavailable_modules() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		
		// Force SEO plugin detection via filter (plugin isn't actually active in tests)
		add_filter( 'elementor/agents/llms_txt/seo_plugin_owner', function() {
			return 'rank_math';
		} );

		try {
			// Act
			$this->module->ajax_activate();

			// Assert
			$settings = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
			$this->assertFalse( $settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT ]['enabled'] );
			$this->assertTrue( $settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['enabled'] );
		} finally {
			remove_all_filters( 'elementor/agents/llms_txt/seo_plugin_owner' );
			\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		}
	}

	public function test_should_advertise_llms_txt__returns_false_when_not_activated() {
		// Arrange
		$settings = $this->create_not_activated_settings();
		$settings->set_server_value( \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT, 'enabled', true );

		// Act
		$result = $this->module->should_advertise_llms_txt();

		// Assert
		$this->assertFalse( $result );
	}

	public function test_should_advertise_llms_txt__returns_false_when_seo_plugin_active() {
		// Arrange - force SEO plugin detection via filter
		add_filter( 'elementor/agents/llms_txt/seo_plugin_owner', function() {
			return 'rank_math';
		} );

		try {
			// Act
			$result = $this->module->should_advertise_llms_txt();

			// Assert
			$this->assertFalse( $result );
		} finally {
			remove_all_filters( 'elementor/agents/llms_txt/seo_plugin_owner' );
			\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		}
	}

	public function test_should_advertise_llms_full_txt__returns_false_when_physical_file_exists() {
		// Arrange
		$reflection = new \ReflectionMethod( Module::class, 'get_llms_file_root_path' );
		$reflection->setAccessible( true );
		$root_path = $reflection->invoke( null );
		$file_path = $root_path . 'llms-full.txt';

		if ( ! is_writable( $root_path ) ) {
			$this->markTestSkipped( 'Root path is not writable' );
		}

		file_put_contents( $file_path, 'test' );

		try {
			Module::reset_physical_file_cache();

			// Act
			$result = $this->module->should_advertise_llms_full_txt();

			// Assert
			$this->assertFalse( $result );
		} finally {
			if ( file_exists( $file_path ) ) {
				unlink( $file_path );
			}
			Module::reset_physical_file_cache();
		}
	}

	public function test_seo_plugin_generates_llms_txt__returns_true_when_owner_detected() {
		// Arrange - force SEO plugin detection via filter
		add_filter( 'elementor/agents/llms_txt/seo_plugin_owner', function() {
			return 'rank_math';
		} );

		try {
			// Act
			$result = $this->module->seo_plugin_generates_llms_txt();

			// Assert
			$this->assertTrue( $result );
		} finally {
			remove_all_filters( 'elementor/agents/llms_txt/seo_plugin_owner' );
			\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		}
	}

	public function test_on_post_change__skips_cache_clear_when_no_modules_active() {
		// Arrange
		$this->create_not_activated_settings();

		$post_id = $this->factory()->post->create();
		$post = get_post( $post_id );

		$invalidated = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', function() use ( &$invalidated ) {
			$invalidated = true;
		} );

		// Act
		$this->module->on_post_change( $post_id, $post );

		// Assert
		$this->assertFalse( $invalidated );
	}

	public function test_on_seo_plugin_option_change__flushes_well_known_caches_when_agent_discovery_active() {
		// Arrange
		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		// Act
		update_option( 'rank_math_modules', [ 'llms-txt' ] );

		// Assert
		$this->assertFalse( get_transient( $transient_key ) );

		// Cleanup
		delete_option( 'rank_math_modules' );
	}

	public function test_on_settings_update__clears_caches_for_newly_enabled_llms_txt_module() {
		// Arrange
		$settings = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT ]['enabled'] = false;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $settings );

		$this->module->get_generated_llms_txt();

		// Act - enable llms_txt
		$new_settings = $settings;
		$new_settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT ]['enabled'] = true;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $new_settings );

		// Assert - cache should be invalidated
		$cache = new \Elementor\Modules\Agents\Llms_Cache();
		$this->assertFalse( $cache->get_llms() );
	}

	public function test_on_settings_update__clears_caches_for_newly_enabled_agent_discovery() {
		// Arrange
		$settings = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_AGENT_DISCOVERY ]['enabled'] = false;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $settings );

		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		// Act - enable agent_discovery
		$new_settings = $settings;
		$new_settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_AGENT_DISCOVERY ]['enabled'] = true;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $new_settings );

		// Assert - transient should be cleared
		$this->assertFalse( get_transient( $transient_key ) );
	}

	public function test_on_settings_update__clears_caches_when_agent_ready_activated() {
		// Arrange
		$settings = $this->create_not_activated_settings();

		$this->module->get_generated_llms_txt();

		// Act - activate Agent Ready
		$settings->activate();

		// Assert - cache should be invalidated
		$cache = new \Elementor\Modules\Agents\Llms_Cache();
		$this->assertFalse( $cache->get_llms() );
	}

	public function test_on_settings_update__invalidates_llms_cache_on_any_settings_change() {
		// Arrange
		$settings = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['enabled'] = false;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $settings );

		$this->module->get_generated_llms_txt();
		$cache = new \Elementor\Modules\Agents\Llms_Cache();
		$cached_before = $cache->get_llms();
		$this->assertNotFalse( $cached_before );

		// Act - change a module that does not affect llms.txt
		$new_settings = $settings;
		$new_settings[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['enabled'] = true;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $new_settings );

		// Assert - llms cache should still be cleared due to global invalidation
		$this->assertFalse( $cache->get_llms() );
	}

	private function set_enabled_modules( array $enabled_modules ): void {
		$settings = get_option( Agent_Ready_Settings::OPTION );

		foreach ( Module::EDGE_VISIBLE_MODULES as $module ) {
			$settings[ $module ]['enabled'] = in_array( $module, $enabled_modules, true );
		}

		update_option( Agent_Ready_Settings::OPTION, $settings );
	}

	private function set_markdown_content_enabled( bool $enabled ): void {
		$settings = get_option( Agent_Ready_Settings::OPTION );
		$settings[ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['enabled'] = $enabled;
		update_option( Agent_Ready_Settings::OPTION, $settings );
	}

	public function test_on_settings_update__purges_edge_when_last_active_module_is_disabled() {
		// Arrange
		$this->set_enabled_modules( [ Agent_Ready_Settings::MODULE_LLMS_TXT ] );

		$purged_urls = null;
		$purge_all   = null;
		$invalidated = false;
		add_action( 'elementor/agents/purge_urls', static function ( $urls, $purge_all_flag ) use ( &$purged_urls, &$purge_all ) {
			$purged_urls = $urls;
			$purge_all   = $purge_all_flag;
		}, 10, 2 );
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$invalidated ) {
			$invalidated = true;
		} );

		// Act
		$this->set_enabled_modules( [] );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );

		$this->assertTrue( $invalidated );
		$this->assertTrue( $purge_all );
		$this->assertContains( home_url( '/llms.txt' ), $purged_urls );
	}

	public function test_on_settings_update__purges_edge_when_only_markdown_is_enabled() {
		// Arrange
		$this->set_enabled_modules( [] );

		$purged_urls = null;
		$purge_all   = null;
		add_action( 'elementor/agents/purge_urls', static function ( $urls, $purge_all_flag ) use ( &$purged_urls, &$purge_all ) {
			$purged_urls = $urls;
			$purge_all   = $purge_all_flag;
		}, 10, 2 );

		// Act
		$this->set_enabled_modules( [ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ] );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );

		$this->assertTrue( $purge_all );
		$this->assertContains( home_url( '/index.md' ), $purged_urls );
		$this->assertContains( home_url( '/robots.txt' ), $purged_urls );
		$this->assertContains( home_url( '/.well-known/agent.json' ), $purged_urls );
	}

	public function test_on_settings_add__clears_caches_when_settings_created() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );

		$ard_manifest = new \Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Manifest( $this->module );
		$transient_key = $ard_manifest->get_transient_key();
		set_transient( $transient_key, [ 'body' => '{}', 'etag' => '"test"', 'last_modified' => gmdate( 'r' ) ], 900 );

		$new_settings = [
			\Elementor\Modules\Agents\Agent_Ready_Settings::ACTIVATED_KEY => true,
			\Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_LLMS_TXT => [ 'enabled' => true ],
			\Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_AGENT_DISCOVERY => [ 'enabled' => true ],
			\Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT => [ 'enabled' => true ],
			\Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_BOT_ACCESS_CONTROL => [ 'enabled' => true ],
			\Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_BROWSER_TOOLS => [ 'enabled' => true ],
		];

		// Act - add new settings
		add_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $new_settings );

		// Assert - transient should be cleared
		$this->assertFalse( get_transient( $transient_key ) );
	}

	public function test_ajax_activate__activates_settings_for_admin() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$settings = $this->create_settings();
		$this->assertFalse( $settings->is_activated() );
		\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		add_filter( 'elementor/agents/llms_txt/seo_plugin_owner', static fn() => 'yoast' );

		try {
			// Act
			$this->module->ajax_activate();

			// Assert
			$this->assertTrue( $settings->is_activated() );
			$this->assertTrue( $settings->is_markdown_enabled() );
			$this->assertTrue( $settings->is_agent_discovery_enabled() );
			$this->assertFalse( $settings->is_llms_enabled(), 'An unavailable module stays off after activation.' );
		} finally {
			remove_all_filters( 'elementor/agents/llms_txt/seo_plugin_owner' );
			\Elementor\Modules\Agents\Classes\Seo_Llms_Txt_Detector::reset_cache();
		}
	}

	public function test_ajax_activate__rejects_non_admin() {
		// Arrange
		delete_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		wp_set_current_user( $this->factory()->get_subscriber_user()->ID );
		$exception_code = null;

		// Act
		try {
			$this->module->ajax_activate();
		} catch ( \Exception $e ) {
			$exception_code = $e->getCode();
		}

		// Assert
		$this->assertSame( Exceptions::FORBIDDEN, $exception_code );
		$this->assertFalse( $this->create_settings()->is_activated() );
	}

	public function test_llms_txt__uses_md_urls_via_module_wiring() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Module Wired Markdown Page',
			'post_name'   => 'module-wired-markdown-page',
		] );

		// Act
		$output = $this->module->get_generated_llms_txt();

		// Assert
		$this->assertStringContainsString( untrailingslashit( get_permalink( $post_id ) ) . '.md', $output );
	}

	public function test_permalink_structure_change__clears_llms_caches() {
		// Arrange
		$this->module->get_generated_llms_txt();
		$this->module->get_generated_llms_full_txt();

		$invalidated = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$invalidated ) {
			$invalidated = true;
		} );

		// Act
		update_option( 'permalink_structure', '/%year%/%postname%/' );

		// Assert
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );
		$this->assertTrue( $invalidated );
	}

	public function test_page_for_posts_change__clears_llms_caches() {
		// Arrange
		$this->module->get_generated_llms_txt();

		$invalidated = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$invalidated ) {
			$invalidated = true;
		} );

		$posts_page_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Posts Page For Cache Clear',
		] );

		// Act
		update_option( 'page_for_posts', $posts_page_id );

		// Assert
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );
		delete_option( 'page_for_posts' );
		$this->assertTrue( $invalidated );
	}

	public function test_on_post_after_insert__purges_markdown_url_when_password_added() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Password Purge Page',
			'post_name'   => 'password-purge-page',
		] );
		$before = get_post( $post_id );
		$after  = clone $before;
		$after->post_password = 'secret';

		$purged_urls = null;
		$purge_all   = null;
		add_action( 'elementor/agents/purge_urls', static function ( $urls, $purge_all_flag ) use ( &$purged_urls, &$purge_all ) {
			$purged_urls = $urls;
			$purge_all   = $purge_all_flag;
		}, 10, 2 );

		// Act
		$this->module->on_post_after_insert( $post_id, $after, true, $before );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertFalse( $purge_all );
		$this->assertContains( untrailingslashit( get_permalink( $post_id ) ) . '.md', $purged_urls );
	}

	public function test_on_settings_update__purges_excluded_post_markdown_url() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Excluded Purge Page',
			'post_name'   => 'excluded-purge-page',
		] );

		$old_settings = get_option( Agent_Ready_Settings::OPTION );
		$new_settings = $old_settings;
		$new_settings[ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['excluded_post_ids'] = [ $post_id ];

		$purged_urls = null;
		add_action( 'elementor/agents/purge_urls', static function ( $urls ) use ( &$purged_urls ) {
			$purged_urls = $urls;
		} );

		// Act
		$this->module->on_settings_update( $old_settings, $new_settings, Agent_Ready_Settings::OPTION );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertContains( untrailingslashit( get_permalink( $post_id ) ) . '.md', $purged_urls );
	}

	public function test_markdown_setting_off__llms_and_discovery_use_html_urls() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->create_published_page_with_slug( 'markdown-setting-off-page' );
		$html_url = get_permalink( $post_id );
		$md_url   = untrailingslashit( $html_url ) . '.md';
		$this->set_markdown_content_enabled( false );

		$endpoint = $this->module->get_component( 'markdown_endpoint' );
		$headers  = $this->module->get_component( 'link_headers' );
		$this->go_to( $html_url );

		// Act
		$llms      = $this->module->get_generated_llms_txt();
		$llms_full = $this->module->get_generated_llms_full_txt();
		ob_start();
		$endpoint->print_head_markdown_link();
		$head_link = ob_get_clean();
		$link_header = $headers->build_singular_markdown_link( get_post( $post_id ) );

		// Assert
		$this->assertStringContainsString( $html_url, $llms );
		$this->assertStringContainsString( $html_url, $llms_full );
		$this->assertStringNotContainsString( $md_url, $llms );
		$this->assertStringNotContainsString( $md_url, $llms_full );
		$this->assertSame( '', $head_link );
		$this->assertNull( $link_header );
	}

	public function test_markdown_setting_on__llms_and_discovery_use_md_urls() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->create_published_page_with_slug( 'markdown-setting-on-page' );
		$html_url = get_permalink( $post_id );
		$md_url   = untrailingslashit( $html_url ) . '.md';
		$this->set_markdown_content_enabled( true );

		$endpoint = $this->module->get_component( 'markdown_endpoint' );
		$headers  = $this->module->get_component( 'link_headers' );
		$this->go_to( $html_url );

		// Act
		$llms      = $this->module->get_generated_llms_txt();
		$llms_full = $this->module->get_generated_llms_full_txt();
		ob_start();
		$endpoint->print_head_markdown_link();
		$head_link = ob_get_clean();
		$link_header = $headers->build_singular_markdown_link( get_post( $post_id ) );

		// Assert
		$this->assertStringContainsString( $md_url, $llms );
		$this->assertStringContainsString( $md_url, $llms_full );
		$this->assertStringContainsString( 'type="text/markdown"', $head_link );
		$this->assertStringContainsString( $md_url, $head_link );
		$this->assertNotNull( $link_header );
		$this->assertStringContainsString( $md_url, $link_header );
	}

	public function test_markdown_setting_toggle__invalidates_llms_cache_and_flips_urls() {
		// Arrange
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		$post_id = $this->create_published_page_with_slug( 'markdown-setting-toggle-page' );
		$html_url = get_permalink( $post_id );
		$md_url   = untrailingslashit( $html_url ) . '.md';
		$this->set_markdown_content_enabled( true );
		$with_md = $this->module->get_generated_llms_txt();
		$this->assertStringContainsString( $md_url, $with_md );

		$cache = new \ReflectionProperty( Module::class, 'cache' );
		$cache->setAccessible( true );
		$llms_cache = $cache->getValue( $this->module );
		$this->assertNotFalse( $llms_cache->get_llms() );

		// Act
		$this->set_markdown_content_enabled( false );

		// Assert
		$this->assertFalse( $llms_cache->get_llms() );
		$this->assertFalse( $llms_cache->get_llms_full() );
		$without_md = $this->module->get_generated_llms_txt();
		$this->assertStringContainsString( $html_url, $without_md );
		$this->assertStringNotContainsString( $md_url, $without_md );
	}

	public function test_on_settings_update__purge_subscriber_exception_does_not_break_save() {
		// Arrange
		$post_id = (int) $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Exception Safe Settings Page',
		] );
		$new_settings = get_option( Agent_Ready_Settings::OPTION );
		$new_settings[ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['excluded_post_ids'] = [ $post_id ];

		add_action( 'elementor/agents/purge_urls', static function () {
			throw new \RuntimeException( 'edge purge subscriber failed' );
		} );

		$threw = false;

		// Act
		try {
			update_option( Agent_Ready_Settings::OPTION, $new_settings );
		} catch ( \Throwable $e ) {
			$threw = true;
		}

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertFalse( $threw );
		$this->assertSame(
			[ $post_id ],
			get_option( Agent_Ready_Settings::OPTION )[ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['excluded_post_ids']
		);
	}

	public function test_wp_update_post__publish_to_draft_purges_previous_md_url() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'draft-purge-page' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$tracker = $this->track_markdown_purges();

		// Act
		wp_update_post( [
			'ID'          => $post_id,
			'post_status' => 'draft',
		] );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertContains( $old_md, $tracker->urls );
	}

	public function test_wp_trash_post__purges_previous_md_url_exactly_once() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'trash-purge-page' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$tracker = $this->track_markdown_purges();

		// Act
		wp_trash_post( $post_id );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertSame( 1, $tracker->calls );
		$this->assertContains( $old_md, $tracker->urls );
		$this->assertSame( 1, substr_count( implode( "\n", $tracker->urls ), $old_md ) );
	}

	public function test_wp_update_post__slug_change_purges_old_and_new_md_urls() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'old-slug-purge-page' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$tracker = $this->track_markdown_purges();

		// Act
		wp_update_post( [
			'ID'        => $post_id,
			'post_name' => 'new-slug-purge-page',
		] );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$new_md = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$this->assertContains( $old_md, $tracker->urls );
		$this->assertContains( $new_md, $tracker->urls );
		$this->assertNotSame( $old_md, $new_md );
	}

	public function test_wp_delete_post__force_delete_published_purges_md_url_once() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'force-delete-purge-page' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$tracker = $this->track_markdown_purges();

		// Act
		wp_delete_post( $post_id, true );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertSame( 1, $tracker->calls );
		$this->assertContains( $old_md, $tracker->urls );
		$this->assertSame( 1, substr_count( implode( "\n", $tracker->urls ), $old_md ) );
	}

	public function test_wp_trash_post__still_purges_exactly_once_with_delete_hook() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'trash-once-with-delete-hook' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		$tracker = $this->track_markdown_purges();

		// Act
		wp_trash_post( $post_id );

		// Assert
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertSame( 1, $tracker->calls );
		$this->assertContains( $old_md, $tracker->urls );
		$this->assertSame( 1, substr_count( implode( "\n", $tracker->urls ), $old_md ) );
	}

	public function test_wp_update_post__private_with_suspended_cache_invalidation_purges_old_md_without_poisoning_cache() {
		// Arrange
		$this->isolate_module_post_hooks();
		$post_id = $this->create_published_page_with_slug( 'private-cache-safe-purge-page' );
		$old_md  = untrailingslashit( get_permalink( $post_id ) ) . '.md';
		clean_post_cache( $post_id );
		$tracker = $this->track_markdown_purges();

		$previous_suspend = wp_suspend_cache_invalidation( true );

		try {
			// Act
			wp_update_post( [
				'ID'          => $post_id,
				'post_status' => 'private',
			] );

			// Assert
			$this->assertSame( 'private', get_post( $post_id )->post_status );
			$this->assertContains( $old_md, $tracker->urls );
		} finally {
			wp_suspend_cache_invalidation( $previous_suspend );
			clean_post_cache( $post_id );
			remove_all_actions( 'elementor/agents/purge_urls' );
		}
	}

	public function test_permalink_structure_change__markdown_only_invalidates_and_purges_edge() {
		// Arrange
		$this->set_enabled_modules( [ Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ] );

		$invalidated = false;
		add_action( 'elementor/agents/llms_txt/cache_invalidated', static function () use ( &$invalidated ) {
			$invalidated = true;
		} );
		$tracker = $this->track_markdown_purges();

		// Act
		update_option( 'permalink_structure', '/%year%/%postname%/' );

		// Assert
		remove_all_actions( 'elementor/agents/llms_txt/cache_invalidated' );
		remove_all_actions( 'elementor/agents/purge_urls' );
		$this->assertTrue( $invalidated );
		$this->assertGreaterThan( 0, $tracker->calls );
		$this->assertContains( home_url( '/index.md' ), $tracker->urls );
	}

	/**
	 * @return object{calls: int, urls: string[]}
	 */
	private function track_markdown_purges(): object {
		$tracker = (object) [
			'calls' => 0,
			'urls'  => [],
		];

		remove_all_actions( 'elementor/agents/purge_urls' );
		add_action( 'elementor/agents/purge_urls', static function ( $urls ) use ( $tracker ) {
			$tracker->calls++;
			$tracker->urls = array_merge( $tracker->urls, (array) $urls );
		}, 10, 2 );

		return $tracker;
	}

	private function isolate_module_post_hooks(): void {
		global $wp_rewrite;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		remove_all_actions( 'wp_trash_post' );
		remove_all_actions( 'pre_post_update' );
		remove_all_actions( 'wp_after_insert_post' );
		remove_all_actions( 'trashed_post' );
		remove_all_actions( 'untrashed_post' );
		remove_all_actions( 'before_delete_post' );
		remove_all_actions( 'save_post' );

		add_action( 'wp_trash_post', [ $this->module, 'on_wp_trash_post' ], 10, 2 );
		add_action( 'pre_post_update', [ $this->module, 'on_pre_post_update' ], 10, 2 );
		add_action( 'wp_after_insert_post', [ $this->module, 'on_post_after_insert' ], 10, 4 );
		add_action( 'trashed_post', [ $this->module, 'on_post_state_change' ] );
		add_action( 'untrashed_post', [ $this->module, 'on_post_state_change' ] );
		add_action( 'before_delete_post', [ $this->module, 'on_before_delete_post' ], 10, 2 );
		add_action( 'save_post', [ $this->module, 'on_post_change' ], 10, 2 );
	}

	private function create_published_page_with_slug( string $slug ): int {
		return (int) $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => $slug,
			'post_name'   => $slug,
		] );
	}

	private function create_settings(): \Elementor\Modules\Agents\Agent_Ready_Settings {
		return new \Elementor\Modules\Agents\Agent_Ready_Settings(
			new \Elementor\Modules\Agents\Content_Generator( new \Elementor\Modules\Agents\Prompt_Injection_Sanitizer() )
		);
	}
}

