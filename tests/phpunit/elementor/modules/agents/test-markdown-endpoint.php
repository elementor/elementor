<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Classes\Post_Noindex;
use Elementor\Modules\Agents\Components\Readability\Markdown_Endpoint;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Markdown_Manual_Content;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Markdown_Endpoint extends Elementor_Test_Base {

	private Markdown_Endpoint $endpoint;

	private Agent_Ready_Settings $settings;

	private string $original_request_uri;

	private $original_http_accept;

	public function setUp(): void {
		parent::setUp();

		global $wp_rewrite;

		$this->original_request_uri = $_SERVER['REQUEST_URI'] ?? '/';
		$this->original_http_accept = $_SERVER['HTTP_ACCEPT'] ?? null;

		$wp_rewrite->set_permalink_structure( '' );
		$wp_rewrite->set_permalink_structure( '/%postname%/' );
		flush_rewrite_rules();

		delete_option( Agent_Ready_Settings::OPTION );

		$this->settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->endpoint = new Markdown_Endpoint( $this->settings, new Markdown_Manual_Content( new Content_Generator( new Prompt_Injection_Sanitizer() ) ) );
	}

	public function tearDown(): void {
		$_SERVER['REQUEST_URI'] = $this->original_request_uri;

		if ( null === $this->original_http_accept ) {
			unset( $_SERVER['HTTP_ACCEPT'] );
		} else {
			$_SERVER['HTTP_ACCEPT'] = $this->original_http_accept;
		}

		unset( $_GET['format'] );

		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function test_on_parse_request__resolves_published_page_from_md_path() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Markdown Path Test',
			'post_name'   => 'markdown-path-test',
		] );
		$_SERVER['REQUEST_URI'] = '/markdown-path-test.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__ignores_non_md_paths() {
		// Arrange
		$this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_name'   => 'plain-page',
		] );
		$_SERVER['REQUEST_URI'] = '/plain-page';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertFalse( $this->get_private_property( 'serving_md' ) );
		$this->assertNull( $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__ignores_unknown_md_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/does-not-exist.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertFalse( $this->get_private_property( 'serving_md' ) );
		$this->assertNull( $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__matches_subdirectory_install() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_name'   => 'subdir-page',
		] );
		$_SERVER['REQUEST_URI'] = '/blog/subdir-page.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__resolves_percent_encoded_non_latin_slug() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'שלום',
			'post_name'   => '%d7%a9%d7%9c%d7%95%d7%9d',
		] );
		$_SERVER['REQUEST_URI'] = '/%D7%A9%D7%9C%D7%95%D7%9D.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__resolves_percent_encoded_cyrillic_slug() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Привет',
			'post_name'   => '%d0%bf%d1%80%d0%b8%d0%b2%d0%b5%d1%82',
		] );
		$_SERVER['REQUEST_URI'] = '/%D0%BF%D1%80%D0%B8%D0%B2%D0%B5%D1%82.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__resolves_hierarchical_child_page() {
		// Arrange
		$parent_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_name'   => 'parent',
		] );
		$child_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_name'   => 'child',
			'post_parent' => $parent_id,
		] );
		$_SERVER['REQUEST_URI'] = '/parent/child.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $child_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__resolves_custom_post_type() {
		// Arrange
		register_post_type( 'book', [ 'public' => true ] );
		flush_rewrite_rules();

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'book',
			'post_status' => 'publish',
			'post_name'   => 'my-book',
		] );
		$_SERVER['REQUEST_URI'] = '/book/my-book.md';

		try {
			// Act
			$this->endpoint->on_parse_request( new \WP() );

			// Assert
			$this->assertTrue( $this->get_private_property( 'serving_md' ) );
			$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
		} finally {
			unregister_post_type( 'book' );
		}
	}

	public function test_on_parse_request__subdirectory_install_with_encoded_slug() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'שלום',
			'post_name'   => '%d7%a9%d7%9c%d7%95%d7%9d',
		] );
		$_SERVER['REQUEST_URI'] = '/blog/%D7%A9%D7%9C%D7%95%D7%9D.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertTrue( $this->get_private_property( 'serving_md' ) );
		$this->assertSame( $post_id, $this->get_private_property( 'md_post_id' ) );
	}

	public function test_on_parse_request__rejects_blogpost_on_blog_install() {
		// Arrange
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog';
		} );

		$this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_name'   => 'post',
		] );
		$_SERVER['REQUEST_URI'] = '/blogpost.md';

		// Act
		$this->endpoint->on_parse_request( new \WP() );

		// Cleanup
		remove_all_filters( 'home_url' );

		// Assert
		$this->assertFalse( $this->get_private_property( 'serving_md' ) );
	}

	public function test_is_markdown_access_allowed__denies_draft_post() {
		$post = get_post( $this->factory()->post->create( [
			'post_status' => 'draft',
			'post_title'  => 'Draft Markdown Page',
		] ) );

		$this->assertFalse( $this->endpoint->is_markdown_access_allowed( $post ) );
	}

	public function test_is_markdown_access_allowed__denies_private_post() {
		$post = get_post( $this->factory()->post->create( [
			'post_status' => 'private',
			'post_title'  => 'Private Markdown Page',
		] ) );

		$this->assertFalse( $this->endpoint->is_markdown_access_allowed( $post ) );
	}

	public function test_is_markdown_access_allowed__denies_password_protected_post() {
		$post = get_post( $this->factory()->post->create( [
			'post_status'   => 'publish',
			'post_password' => 'secret',
		] ) );

		$this->assertFalse( $this->endpoint->is_markdown_access_allowed( $post ) );
	}

	public function test_is_markdown_access_allowed__denies_noindex_post() {
		$post = get_post( $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Noindex Markdown Page',
		] ) );
		update_post_meta( $post->ID, '_yoast_wpseo_meta-robots-noindex', '1' );

		$this->assertFalse( $this->endpoint->is_markdown_access_allowed( $post ) );
	}

	public function test_is_markdown_access_allowed__allows_published_page_by_default() {
		// Arrange
		$post = $this->create_published_page();

		// Act
		$is_allowed = $this->endpoint->is_markdown_access_allowed( $post );

		// Assert
		$this->assertTrue( $is_allowed );
	}

	public function test_is_markdown_access_allowed__denies_when_markdown_is_disabled() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'enabled', false );

		// Act
		$is_allowed = $this->endpoint->is_markdown_access_allowed( $post );

		// Assert
		$this->assertFalse( $is_allowed );
	}

	public function test_is_markdown_access_allowed__denies_excluded_post_type() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'post_types', [ 'post' ] );

		// Act
		$is_allowed = $this->endpoint->is_markdown_access_allowed( $post );

		// Assert
		$this->assertFalse( $is_allowed );
	}

	public function test_is_markdown_access_allowed__denies_excluded_post() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'excluded_post_ids', [ $post->ID ] );

		// Act
		$is_allowed = $this->endpoint->is_markdown_access_allowed( $post );

		// Assert
		$this->assertFalse( $is_allowed );
	}

	public function test_filter_should_serve__blocks_excluded_post() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'excluded_post_ids', [ $post->ID ] );

		// Act
		$should_serve = $this->endpoint->filter_should_serve( true, $post );

		// Assert
		$this->assertFalse( $should_serve );
	}

	public function test_filter_should_serve__passes_through_when_markdown_is_disabled() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'enabled', false );

		// Act & Assert - should pass through incoming value
		$this->assertTrue( $this->endpoint->filter_should_serve( true, $post ) );
		$this->assertFalse( $this->endpoint->filter_should_serve( false, $post ) );
	}

	public function test_filter_should_serve__blocks_noindex_post() {
		// Arrange
		$post = $this->create_published_page();
		update_post_meta( $post->ID, '_yoast_wpseo_meta-robots-noindex', '1' );

		// Act
		$should_serve = $this->endpoint->filter_should_serve( true, $post );

		// Assert
		$this->assertFalse( $should_serve );
	}

	public function test_filter_should_serve__passes_through_when_post_is_included() {
		// Arrange
		$post = $this->create_published_page();

		// Act & Assert
		$this->assertTrue( $this->endpoint->filter_should_serve( true, $post ) );
		$this->assertFalse( $this->endpoint->filter_should_serve( false, $post ) );
	}

	public function test_build_markdown__includes_frontmatter_and_body() {
		// Arrange
		$post = get_post( $this->factory()->post->create( [
			'post_status'  => 'publish',
			'post_title'   => 'Published Markdown Page',
			'post_content' => 'Body content for markdown.',
		] ) );

		// Act
		$output = $this->endpoint->build_markdown( $post );

		// Assert
		$this->assertMatchesRegularExpression( '/---\s*\n[\s\S]*?\n---/', $output );
		$this->assertStringContainsString( 'Body content for markdown.', $output );
	}

	public function test_build_markdown__returns_manual_override_instead_of_generated_markdown() {
		// Arrange
		$post = $this->create_published_page();
		( new Markdown_Manual_Content( new Content_Generator( new Prompt_Injection_Sanitizer() ) ) )->save( $post->ID, '# Hand written' );

		// Act
		$output = $this->endpoint->build_markdown( $post );

		// Assert
		$this->assertSame( '# Hand written', $output );
	}

	public function test_filter_should_serve__blocks_markdown_render_when_post_has_manual_override() {
		// Arrange
		$post = $this->create_published_page();
		( new Markdown_Manual_Content( new Content_Generator( new Prompt_Injection_Sanitizer() ) ) )->save( $post->ID, '# Hand written' );

		// Act
		$should_serve = $this->endpoint->filter_should_serve( true, $post );

		// Assert
		$this->assertFalse( $should_serve );
	}

	public function test_send_headers__emits_markdown_response_headers() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Header Test Page',
		] );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		$this->assertSame( 'text/markdown; charset=utf-8', $headers['Content-Type'] );
		$this->assertSame( 'nosniff', $headers['X-Content-Type-Options'] );
		$this->assertSame( 'Accept', $headers['Vary'] );
		$this->assertSame( 'noindex', $headers['X-Robots-Tag'] );
		$this->assertStringContainsString( 'rel="canonical"', $headers['Link'] );
	}

	public function test_build_response_headers__disables_caching_and_keeps_vary_accept() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'No Cache Test Page',
		] );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		$this->assertStringContainsString( 'no-store', $headers['Cache-Control'] );
		$this->assertSame( 'Accept', $headers['Vary'] );
		$this->assertStringNotContainsString( 'public', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_allows_public_cache() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Public Cache Md Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		$this->assertSame( 'public, max-age=300', $headers['Cache-Control'] );
		$this->assertSame( 'noindex', $headers['X-Robots-Tag'] );
		$this->assertSame(
			'<' . esc_url_raw( get_permalink( $post_id ) ) . '>; rel="canonical"',
			$headers['Link']
		);
		$this->assertArrayNotHasKey( 'Expires', $headers );
		$this->assertArrayNotHasKey( 'Pragma', $headers );
	}

	public function test_build_response_headers__md_path_max_age_is_filterable() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Filterable Cache Md Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );
		add_filter( 'elementor/agents/markdown/cache_max_age', static fn() => 120 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		remove_all_filters( 'elementor/agents/markdown/cache_max_age' );
		$this->assertSame( 'public, max-age=120', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_clamps_negative_max_age_to_zero() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Negative Cache Md Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );
		add_filter( 'elementor/agents/markdown/cache_max_age', static fn() => -10 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		remove_all_filters( 'elementor/agents/markdown/cache_max_age' );
		$this->assertSame( 'public, max-age=0', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_clamps_max_age_to_one_hour() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Clamped Cache Md Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );
		add_filter( 'elementor/agents/markdown/cache_max_age', static fn() => 99999 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		remove_all_filters( 'elementor/agents/markdown/cache_max_age' );
		$this->assertSame( 'public, max-age=3600', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_uses_no_store_when_logged_in() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Logged In Md Cache Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( $this->factory()->get_administrator_user()->ID );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		$this->assertStringContainsString( 'no-store', $headers['Cache-Control'] );
		$this->assertStringNotContainsString( 'public', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_logged_in_ignores_cache_max_age_filter() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Logged In Ignores Max Age Page',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( $this->factory()->get_administrator_user()->ID );
		add_filter( 'elementor/agents/markdown/cache_max_age', static fn() => 600 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		remove_all_filters( 'elementor/agents/markdown/cache_max_age' );
		$this->assertStringContainsString( 'no-store', $headers['Cache-Control'] );
		$this->assertStringNotContainsString( 'public', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_uses_no_store_for_password_protected_with_cookie() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status'   => 'publish',
			'post_title'    => 'Password Protected Md Cache Page',
			'post_password' => 'secret',
		] );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );

		require_once ABSPATH . WPINC . '/class-phpass.php';
		$hasher = new \PasswordHash( 8, true );
		$cookie = 'wp-postpass_' . COOKIEHASH;
		// Matches wp-login.php?action=postpass: HashPassword( plain password ).
		// phpcs:ignore WordPressVIPMinimum.Variables.RestrictedVariables.cache_constraints___COOKIE -- test doubles the password cookie.
		$_COOKIE[ $cookie ] = $hasher->HashPassword( 'secret' );

		$this->assertFalse( post_password_required( $post_id ) );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		unset( $_COOKIE[ $cookie ] );
		$this->assertStringContainsString( 'no-store', $headers['Cache-Control'] );
		$this->assertStringNotContainsString( 'public', $headers['Cache-Control'] );
	}

	public function test_build_response_headers__md_path_uses_no_store_for_woo_coming_soon() {
		// Arrange
		require_once dirname( __DIR__, 3 ) . '/stubs/wc-stubs.php';

		$post_id = $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Coming Soon Md Cache Page',
		] );
		update_option( 'woocommerce_coming_soon', 'yes' );
		delete_option( 'woocommerce_store_pages_only' );
		$this->set_private_property( 'serving_md', true );
		wp_set_current_user( 0 );

		// Act
		$headers = $this->endpoint->build_response_headers( $post_id );

		// Assert
		delete_option( 'woocommerce_coming_soon' );
		$this->assertStringContainsString( 'no-store', $headers['Cache-Control'] );
		$this->assertStringNotContainsString( 'public', $headers['Cache-Control'] );
	}

	public function test_get_markdown_url__appends_md_suffix() {
		// Arrange
		$post = $this->create_published_page();

		// Act
		$url = $this->endpoint->get_markdown_url( $post );

		// Assert
		$this->assertSame( untrailingslashit( get_permalink( $post->ID ) ) . '.md', $url );
	}

	public function test_get_markdown_url__uses_index_md_for_front_page() {
		// Arrange
		$post = $this->create_published_page();
		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $post->ID );

		// Act
		$url = $this->endpoint->get_markdown_url( $post );

		// Assert
		$this->assertSame( untrailingslashit( home_url() ) . '/index.md', $url );

		delete_option( 'page_on_front' );
		update_option( 'show_on_front', 'posts' );
	}

	public function test_get_markdown_url__returns_null_for_plain_permalinks() {
		// Arrange
		global $wp_rewrite;

		$post = $this->create_published_page();
		$wp_rewrite->set_permalink_structure( '' );
		flush_rewrite_rules();

		// Act
		$url = $this->endpoint->get_markdown_url( $post );

		// Assert
		$this->assertNull( $url );
	}

	public function test_get_markdown_url__returns_null_when_permalink_has_query_string() {
		// Arrange
		register_post_type( 'book', [
			'public'  => true,
			'rewrite' => false,
		] );
		flush_rewrite_rules();

		$post = get_post( $this->factory()->post->create( [
			'post_type'   => 'book',
			'post_status' => 'publish',
			'post_title'  => 'Query Permalink Book',
		] ) );

		try {
			// Act
			$url = $this->endpoint->get_markdown_url( $post );

			// Assert
			$this->assertStringContainsString( '?', get_permalink( $post->ID ) );
			$this->assertNull( $url );
		} finally {
			unregister_post_type( 'book' );
		}
	}

	public function test_get_markdown_url__returns_null_when_permalink_ends_with_bare_question_or_hash() {
		// Arrange
		$post = $this->create_published_page();
		add_filter( 'page_link', static fn( string $link ) => untrailingslashit( $link ) . '?', 10, 1 );

		// Act
		$url_with_question = $this->endpoint->get_markdown_url( $post );
		remove_all_filters( 'page_link' );
		add_filter( 'page_link', static fn( string $link ) => untrailingslashit( $link ) . '#', 10, 1 );
		$url_with_hash = $this->endpoint->get_markdown_url( $post );
		remove_all_filters( 'page_link' );

		// Assert
		$this->assertNull( $url_with_question );
		$this->assertNull( $url_with_hash );
	}

	public function test_print_head_markdown_link__outputs_for_allowed_post() {
		// Arrange
		$post = $this->create_published_page();
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame(
			'<link rel="alternate" type="text/markdown" href="' . esc_url( untrailingslashit( get_permalink( $post->ID ) ) . '.md' ) . '" />' . "\n",
			$output
		);
	}

	public function test_print_head_markdown_link__omits_when_markdown_disabled() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'enabled', false );
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_print_head_markdown_link__omits_excluded_post() {
		// Arrange
		$post = $this->create_published_page();
		$this->settings->set_server_value( Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT, 'excluded_post_ids', [ $post->ID ] );
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_print_head_markdown_link__omits_noindex_post() {
		// Arrange
		$post = $this->create_published_page();
		update_post_meta( $post->ID, '_yoast_wpseo_meta-robots-noindex', '1' );
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_print_head_markdown_link__omits_password_protected_post() {
		// Arrange
		$post = get_post( $this->factory()->post->create( [
			'post_type'     => 'page',
			'post_status'   => 'publish',
			'post_password' => 'secret',
		] ) );
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_print_head_markdown_link__omits_on_archive() {
		// Arrange
		$this->factory()->post->create( [
			'post_type'   => 'post',
			'post_status' => 'publish',
		] );
		$this->go_to( home_url( '/' ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_print_head_markdown_link__omits_when_plain_permalinks() {
		// Arrange
		global $wp_rewrite;

		$post = $this->create_published_page();
		$wp_rewrite->set_permalink_structure( '' );
		flush_rewrite_rules();
		$this->go_to( get_permalink( $post->ID ) );

		// Act
		ob_start();
		$this->endpoint->print_head_markdown_link();
		$output = ob_get_clean();

		// Assert
		$this->assertSame( '', $output );
	}

	public function test_is_markdown_request__false_without_accept_header() {
		// Arrange
		unset( $_SERVER['HTTP_ACCEPT'] );
		unset( $_GET['format'] );

		// Act & Assert
		$this->assertFalse( $this->endpoint->is_markdown_request() );
	}

	public function test_on_markdown_request_fallback__ignores_html_without_accept() {
		// Arrange
		$post = $this->create_published_page();
		$this->go_to( get_permalink( $post->ID ) );
		unset( $_SERVER['HTTP_ACCEPT'] );
		unset( $_GET['format'] );

		// Act
		$this->endpoint->on_markdown_request_fallback();

		// Assert
		$this->assertFalse( $this->get_private_property( 'serving_md' ) );
	}

	public function test_on_markdown_headers__emits_canonical_and_noindex_headers() {
		// Arrange
		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Markdown Header Hook Page',
		] );

		// Act
		$headers = $this->endpoint->build_markdown_hook_headers( $post_id );

		// Assert
		$this->assertSame( 'Accept', $headers['Vary'] );
		$this->assertSame( 'noindex', $headers['X-Robots-Tag'] );
		$this->assertStringContainsString( 'rel="canonical"', $headers['Link'] );
	}

	public function test_build_response_headers__keeps_ampersand_in_canonical_link() {
		$permalink = 'https://example.test/page?a=1&b=2';
		$filter    = static function () use ( $permalink ) {
			return $permalink;
		};
		add_filter( 'post_link', $filter );

		$post_id = $this->factory()->post->create( [
			'post_status' => 'publish',
			'post_title'  => 'Ampersand Canonical',
		] );

		$response_headers = $this->endpoint->build_response_headers( $post_id );
		$hook_headers     = $this->endpoint->build_markdown_hook_headers( $post_id );
		remove_filter( 'post_link', $filter );

		$expected = '<' . $permalink . '>; rel="canonical"';
		$this->assertSame( $expected, $response_headers['Link'] );
		$this->assertSame( $expected, $hook_headers['Link'] );
		$this->assertStringNotContainsString( '&#038;', $response_headers['Link'] );
	}

	private function create_published_page(): \WP_Post {
		return get_post( $this->factory()->post->create( [
			'post_type'   => 'page',
			'post_status' => 'publish',
			'post_title'  => 'Settings Gated Page',
		] ) );
	}

	public function test_filter_should_serve__preserves_incoming_value_when_markdown_not_active() {
		// Arrange
		$stored = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$stored[ \Elementor\Modules\Agents\Agent_Ready_Settings::ACTIVATED_KEY ] = false;
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $stored );

		$post = $this->create_published_page();

		// Act - should preserve true
		$result_true = $this->endpoint->filter_should_serve( true, $post );
		// Act - should preserve false
		$result_false = $this->endpoint->filter_should_serve( false, $post );

		// Assert
		$this->assertTrue( $result_true );
		$this->assertFalse( $result_false );
	}

	public function test_filter_should_serve__returns_false_when_post_not_in_settings() {
		// Arrange
		$post = $this->create_published_page();

		$stored = get_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION );
		$stored[ \Elementor\Modules\Agents\Agent_Ready_Settings::MODULE_MARKDOWN_CONTENT ]['post_types'] = [ 'post' ];
		update_option( \Elementor\Modules\Agents\Agent_Ready_Settings::OPTION, $stored );

		// Act
		$result = $this->endpoint->filter_should_serve( true, $post );

		// Assert
		$this->assertFalse( $result );
	}

	private function get_private_property( string $name ) {
		$property = new \ReflectionProperty( Markdown_Endpoint::class, $name );
		$property->setAccessible( true );

		return $property->getValue( $this->endpoint );
	}

	private function set_private_property( string $name, $value ): void {
		$property = new \ReflectionProperty( Markdown_Endpoint::class, $name );
		$property->setAccessible( true );
		$property->setValue( $this->endpoint, $value );
	}
}
