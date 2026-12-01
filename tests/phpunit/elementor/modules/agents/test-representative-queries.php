<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Representative_Queries_Builder;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Catalog;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Representative_Queries extends Elementor_Test_Base {

	private $original_blog_public;

	private Module $module;

	private Agent_Ready_Settings $settings;

	private Ard_Catalog $ard_catalog;

	public static function setUpBeforeClass(): void {
		parent::setUpBeforeClass();

		if ( ! class_exists( 'WooCommerce' ) ) {
			require_once __DIR__ . '/fixtures/woocommerce-stub.php';
		}
	}

	public function setUp(): void {
		parent::setUp();
		$this->original_blog_public = get_option( 'blog_public' );

		wp_set_current_user( $this->factory()->get_administrator_user()->ID );

		Module::reset_physical_file_cache();

		delete_option( Agent_Ready_Settings::OPTION );
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );
		delete_transient( 'elementor_agents_wk_ard_catalog' );

		if ( is_multisite() ) {
			wp_cache_flush();
			wp_cache_delete( 'alloptions', 'options' );
		}

		$this->module = Plugin::$instance->modules_manager->get_modules( 'agents' );

		if ( ! $this->module ) {
			$this->fail( 'Agents module not loaded in test environment' );
		}

		$this->settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->ard_catalog = new Ard_Catalog( $this->module );
	}

	public function tearDown(): void {
		update_option( 'blog_public', $this->original_blog_public );
		delete_transient( 'elementor_agents_wk_ard_catalog' );
		delete_option( Agent_Ready_Settings::OPTION );
		delete_option( Module::OPTION_EXISTING_FILE_DECISION );

		Module::reset_physical_file_cache();

		parent::tearDown();
	}

	public function test_no_editing_queries_in_any_entry() {
		if ( ! class_exists( 'Elementor\MCP\Composer\Admin\McpSettingsController' ) ) {
			$this->markTestSkipped( 'MCP package not available' );
		}

		if ( ! class_exists( 'Elementor\Modules\Mcp\Module' ) || ! \Elementor\Modules\Mcp\Module::is_active() ) {
			$this->markTestSkipped( 'MCP module not active' );
		}

		update_option( \Elementor\MCP\Composer\Admin\McpSettingsController::OPTION_NAME, true );

		if ( ! apply_filters( 'elementor/agents/mcp_server/is_active', false ) ) {
			$this->markTestSkipped( 'MCP server not active after enabling option' );
		}

		if ( ! $this->ard_catalog->is_applicable() ) {
			$this->markTestSkipped( 'ARD catalog not applicable' );
		}

		$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
		$method->setAccessible( true );
		$content = $method->invoke( $this->ard_catalog );
		$entries = $content['entries'] ?? [];

		$identifiers = [];
		$mcp_entry   = null;

		foreach ( $entries as $entry ) {
			$identifier = $entry['identifier'] ?? '';

			$this->assertNotEmpty( $identifier, 'Every entry must have an identifier' );
			$this->assertNotContains( $identifier, $identifiers, "Duplicate identifier found: {$identifier}" );

			$identifiers[] = $identifier;

			if ( 'application/mcp-server-card+json' === ( $entry['type'] ?? '' ) || 'application/json' === ( $entry['type'] ?? '' ) ) {
				$display_name = $entry['displayName'] ?? '';

				if ( false !== stripos( $display_name, 'mcp' ) || false !== stripos( $display_name, 'elementor' ) ) {
					$mcp_entry = $entry;
				}
			}
		}

		$this->assertNotNull( $mcp_entry, 'MCP entry must exist in ARD catalog when MCP is active' );
		$this->assertNotEmpty( $mcp_entry['representativeQueries'] ?? [], 'MCP entry must have representative queries' );

		$mcp_description = strtolower( $mcp_entry['description'] ?? '' );
		$this->assertStringNotContainsString( 'edit', $mcp_description, 'MCP entry description must not contain "edit"' );

		$editing_patterns = [
			'edit',
			'update',
			'create',
			'global colors',
			'global fonts',
			'landing page',
			'elementor editor',
		];

		foreach ( $entries as $entry ) {
			$queries = $entry['representativeQueries'] ?? [];

			foreach ( $queries as $query ) {
				$query_lower = strtolower( $query );

				foreach ( $editing_patterns as $pattern ) {
					$this->assertStringNotContainsString(
						$pattern,
						$query_lower,
						"Entry '{$entry['displayName']}' contains editing query: {$query}"
					);
				}
			}
		}
	}

	public function test_blog_site_queries() {
		update_option( 'blogname', 'Test Blog' );
		update_option( 'blogdescription', 'A test blog site' );

		$page_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_title'  => 'About Us',
			'post_status' => 'publish',
		] );

		$cat_id = $this->factory()->category->create( [
			'name' => 'Technology',
			'slug' => 'technology',
		] );

		$post_id = $this->factory()->post->create( [
			'post_title'    => 'Tech Article',
			'post_status'   => 'publish',
			'post_category' => [ $cat_id ],
		] );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$this->assertGreaterThanOrEqual( 2, count( $queries ), 'Should have at least 2 queries' );
		$this->assertLessThanOrEqual( 5, count( $queries ), 'Should have at most 5 queries' );

		$queries_string = implode( ' ', $queries );
		$this->assertStringContainsString( 'Test Blog', $queries_string );
	}

	public function test_woocommerce_shop_queries_with_stub() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			$this->markTestSkipped( 'WooCommerce stub not available' );
		}

		update_option( 'blogname', 'Test Shop' );

		if ( ! taxonomy_exists( 'product_cat' ) ) {
			register_taxonomy( 'product_cat', 'product', [
				'public' => true,
			] );
		}

		$term_id = wp_insert_term( 'Electronics WC Test', 'product_cat' );

		if ( ! is_wp_error( $term_id ) ) {
			$this->factory()->post->create( [
				'post_type'   => 'product',
				'post_status' => 'publish',
				'tax_input'   => [
					'product_cat' => [ $term_id['term_id'] ],
				],
			] );
		}

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$queries_string = implode( ' ', $queries );
		$this->assertStringContainsString( 'sell', $queries_string );
	}

	public function test_empty_site_queries() {
		update_option( 'blogname', 'Empty Site' );
		update_option( 'blogdescription', '' );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$this->assertGreaterThanOrEqual( 1, count( $queries ) );
		$this->assertStringContainsString( 'Empty Site', $queries[0] );
	}

	public function test_noindex_pages_excluded() {
		$page_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_title'  => 'Private Page',
			'post_status' => 'publish',
		] );

		update_post_meta( $page_id, '_yoast_wpseo_meta-robots-noindex', '1' );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$queries_string = implode( ' ', $queries );
		$this->assertStringNotContainsString( 'Private Page', $queries_string );
	}

	public function test_uncategorized_excluded() {
		$cat = get_category_by_slug( 'uncategorized' );

		if ( ! $cat ) {
			$cat_id = $this->factory()->category->create( [
				'name' => 'Uncategorized',
				'slug' => 'uncategorized',
			] );
		} else {
			$cat_id = $cat->term_id;
		}

		$post_id = $this->factory()->post->create( [
			'post_title'    => 'Test Post',
			'post_status'   => 'publish',
			'post_category' => [ $cat_id ],
		] );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$queries_string = implode( ' ', $queries );
		$this->assertStringNotContainsString( 'Uncategorized', $queries_string );
	}

	public function test_blog_public_zero_gives_no_queries() {
		delete_option( 'blog_public' );
		add_option( 'blog_public', '0' );

		wp_cache_delete( 'alloptions', 'options' );

		$this->assertEquals( '0', get_option( 'blog_public' ), 'blog_public should be set to 0' );

		update_option( 'blogname', 'Private Site' );

		$this->factory()->post->create( [
			'post_type'   => 'page',
			'post_title'  => 'About',
			'post_status' => 'publish',
		] );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$this->assertEmpty( $queries, 'When blog_public is 0, no representative queries should be generated. Got: ' . implode( ', ', $queries ) );
	}

	public function test_filter_adds_custom_query() {
		$custom_query = 'Custom query added by filter';

		add_filter( 'elementor/agents/ard/representative_queries', function( $queries, $entry_id, $context ) use ( $custom_query ) {
			$queries[] = $custom_query;
			return $queries;
		}, 10, 3 );

		update_option( 'blogname', 'Filter Test Site' );

		if ( ! $this->ard_catalog->is_applicable() ) {
			$this->markTestSkipped( 'ARD catalog not applicable' );
		}

		$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
		$method->setAccessible( true );
		$content = $method->invoke( $this->ard_catalog );
		$entries = $content['entries'] ?? [];

		$llms_entry = null;

		foreach ( $entries as $entry ) {
			if ( 'text/plain' === ( $entry['type'] ?? '' ) ) {
				$llms_entry = $entry;
				break;
			}
		}

		$this->assertNotNull( $llms_entry, 'llms.txt entry should exist' );
		$queries = $llms_entry['representativeQueries'] ?? [];

		$this->assertContains( $custom_query, $queries, 'Custom query should be in final llms.txt entry after filter and finalization' );
	}

	public function test_filter_clamps_to_max_five() {
		add_filter( 'elementor/agents/ard/representative_queries', function() {
			return [
				'Query 1',
				'Query 2',
				'Query 3',
				'Query 4',
				'Query 5',
				'Query 6',
				'Query 7',
				'Query 8',
				'Query 9',
				'Query 10',
			];
		} );

		update_option( 'blogname', 'Clamp Test Site' );

		if ( ! $this->ard_catalog->is_applicable() ) {
			$this->markTestSkipped( 'ARD catalog not applicable' );
		}

		$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
		$method->setAccessible( true );
		$content = $method->invoke( $this->ard_catalog );
		$entries = $content['entries'] ?? [];

		$llms_entry = null;

		foreach ( $entries as $entry ) {
			if ( 'text/plain' === ( $entry['type'] ?? '' ) ) {
				$llms_entry = $entry;
				break;
			}
		}

		$this->assertNotNull( $llms_entry, 'llms.txt entry should exist' );
		$queries = $llms_entry['representativeQueries'] ?? [];

		$this->assertCount( 5, $queries, 'Filter should clamp to 5 queries via production flow' );
		$this->assertEquals( 'Query 1', $queries[0] );
		$this->assertEquals( 'Query 5', $queries[4] );
	}

	public function test_deduplication_case_insensitive() {
		$builder = new Representative_Queries_Builder();

		$queries = [
			'What is this site?',
			'what is this site?',
			'WHAT IS THIS SITE?',
			'Different query',
		];

		$final = $builder->sanitize_and_finalize( $queries );

		$this->assertCount( 2, $final );
		$this->assertEquals( 'What is this site?', $final[0] );
		$this->assertEquals( 'Different query', $final[1] );
	}

	public function test_cache_invalidation_on_menu_update() {
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', true );

		$fresh_module = new Module();

		$transient_key = $this->ard_catalog->get_transient_key();

		set_transient( $transient_key, [ 'body' => 'cached' ], 3600 );

		$menu_id = wp_create_nav_menu( 'Test Menu' );

		do_action( 'wp_update_nav_menu', $menu_id );

		$cached = get_transient( $transient_key );
		$this->assertFalse( $cached, 'Cache should be invalidated after menu update' );

		wp_delete_nav_menu( $menu_id );
	}

	public function test_cache_invalidation_on_term_create() {
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY, 'enabled', true );

		$fresh_module = new Module();

		$transient_key = $this->ard_catalog->get_transient_key();

		set_transient( $transient_key, [ 'body' => 'cached' ], 3600 );

		$term_id = wp_insert_term( 'Test Category New', 'category' );

		$cached = get_transient( $transient_key );
		$this->assertFalse( $cached, 'Cache should be invalidated after term create' );

		if ( ! is_wp_error( $term_id ) ) {
			wp_delete_term( $term_id['term_id'], 'category' );
		}
	}

	public function test_cache_invalidation_on_blogname_change() {
		$original_blogname = get_option( 'blogname' );

		try {
			new Module();

			update_option( 'blogname', 'Original Site Name' );

			$transient_key = $this->ard_catalog->get_transient_key();

			set_transient( $transient_key, [ 'body' => 'cached' ], 3600 );

			$cached = get_transient( $transient_key );
			$this->assertIsArray( $cached, 'Cache should be stored before blogname change' );

			update_option( 'blogname', 'Updated Site Name' );

			$cached_after = get_transient( $transient_key );
			$this->assertFalse( $cached_after, 'Cache should be invalidated after blogname change' );

			$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
			$method->setAccessible( true );
			$content = $method->invoke( $this->ard_catalog );

			$entries = $content['entries'] ?? [];
			$llms_txt_entry = null;

			foreach ( $entries as $entry ) {
				if ( 'text/plain' === ( $entry['type'] ?? '' ) ) {
					$llms_txt_entry = $entry;
					break;
				}
			}

			$this->assertNotNull( $llms_txt_entry, 'llms.txt entry should exist after regeneration' );
			$queries        = $llms_txt_entry['representativeQueries'] ?? [];
			$current_name   = get_bloginfo( 'name' );
			$site_query     = "What is {$current_name}?";

			$this->assertContains( $site_query, $queries, 'Regenerated queries should use new blogname' );
		} finally {
			update_option( 'blogname', $original_blogname );
		}
	}

	public function test_cache_invalidation_on_blogdescription_change() {
		$original_blogdescription = get_option( 'blogdescription' );

		try {
			new Module();

			$transient_key = $this->ard_catalog->get_transient_key();

			set_transient( $transient_key, [ 'body' => 'cached' ], 3600 );

			$cached = get_transient( $transient_key );
			$this->assertIsArray( $cached, 'Cache should be stored before blogdescription change' );

			update_option( 'blogdescription', 'New Site Description' );

			$cached_after = get_transient( $transient_key );
			$this->assertFalse( $cached_after, 'Cache should be invalidated after blogdescription change' );
		} finally {
			update_option( 'blogdescription', $original_blogdescription );
		}
	}

	public function test_mcp_entry_has_public_queries() {
		if ( ! class_exists( 'Elementor\MCP\Composer\Admin\McpSettingsController' ) ) {
			$this->markTestSkipped( 'MCP package not available' );
		}

		if ( ! class_exists( 'Elementor\Modules\Mcp\Module' ) || ! \Elementor\Modules\Mcp\Module::is_active() ) {
			$this->markTestSkipped( 'MCP module not active' );
		}

		update_option( \Elementor\MCP\Composer\Admin\McpSettingsController::OPTION_NAME, true );

		if ( ! apply_filters( 'elementor/agents/mcp_server/is_active', false ) ) {
			$this->markTestSkipped( 'MCP server not active after enabling option' );
		}

		if ( ! $this->ard_catalog->is_applicable() ) {
			$this->markTestSkipped( 'ARD catalog not applicable' );
		}

		$method = new \ReflectionMethod( Ard_Catalog::class, 'generate_content' );
		$method->setAccessible( true );
		$content = $method->invoke( $this->ard_catalog );
		$entries = $content['entries'] ?? [];

		$mcp_entry = null;

		foreach ( $entries as $entry ) {
			if ( 'application/mcp-server-card+json' === ( $entry['type'] ?? '' ) ) {
				$mcp_entry = $entry;
				break;
			}
		}

		if ( ! $mcp_entry ) {
			$this->markTestSkipped( 'MCP entry not found in ARD catalog' );
		}

		$queries = $mcp_entry['representativeQueries'] ?? [];

		$this->assertNotEmpty( $queries, 'MCP entry should have representative queries' );

		$queries_string = implode( ' ', $queries );
		$this->assertStringContainsString( 'Read', $queries_string );
		$this->assertStringContainsString( 'Search', $queries_string );
	}

	public function test_front_page_excluded_from_navigation_queries() {
		update_option( 'blogname', 'Front Page Test' );

		$home_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_title'  => 'Home',
			'post_status' => 'publish',
		] );

		$about_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_title'  => 'About',
			'post_status' => 'publish',
		] );

		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $home_id );

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$queries_string = implode( ' ', $queries );

		$this->assertStringNotContainsString( 'Home at', $queries_string, 'Front page should not appear in queries' );
		$this->assertStringContainsString( 'About at', $queries_string, 'Non-front pages should appear in queries' );
	}

	public function test_product_categories_prioritized_when_woocommerce_stub_active() {
		if ( ! class_exists( 'WooCommerce' ) ) {
			$this->markTestSkipped( 'WooCommerce stub not available' );
		}

		update_option( 'blogname', 'Shop Priority Test' );

		if ( ! taxonomy_exists( 'product_cat' ) ) {
			register_taxonomy( 'product_cat', 'product', [ 'public' => true ] );
		}

		$post_cat_id = $this->factory()->category->create( [
			'name' => 'Blog News',
			'slug' => 'blog-news',
		] );

		$this->factory()->post->create( [
			'post_title'    => 'Blog Post',
			'post_status'   => 'publish',
			'post_category' => [ $post_cat_id ],
		] );

		$product_cat1 = wp_insert_term( 'Electronics Priority', 'product_cat' );
		$product_cat2 = wp_insert_term( 'Accessories Priority', 'product_cat' );

		if ( ! is_wp_error( $product_cat1 ) ) {
			$this->factory()->post->create( [
				'post_type'   => 'product',
				'post_status' => 'publish',
				'tax_input'   => [ 'product_cat' => [ $product_cat1['term_id'] ] ],
			] );
		}

		if ( ! is_wp_error( $product_cat2 ) ) {
			$this->factory()->post->create( [
				'post_type'   => 'product',
				'post_status' => 'publish',
				'tax_input'   => [ 'product_cat' => [ $product_cat2['term_id'] ] ],
			] );
		}

		$builder = new Representative_Queries_Builder();
		$queries = $builder->build_queries_for_site();

		$queries_string = implode( ' ', $queries );

		$has_product_cat = strpos( $queries_string, 'Electronics Priority' ) !== false || strpos( $queries_string, 'Accessories Priority' ) !== false;

		$this->assertTrue( $has_product_cat, 'When WooCommerce stub is active, product categories should appear in queries. Got: ' . $queries_string );
	}

}
