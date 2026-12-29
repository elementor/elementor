<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Classes\Markdown_Content_Catalog;
use Elementor\Modules\Agents\Classes\Woocommerce_Llms_Guidance;
use Elementor\Modules\Agents\Components\Discovery\Representative_Queries_Builder;
use Elementor\Modules\Agents\Components\Readability\Markdown_Endpoint;
use Elementor\Modules\Agents\Components\Webmcp\Tools\Get_Site_Structure;
use Elementor\Modules\Agents\Components\Webmcp\Tools\Read_Page_Content;
use Elementor\Modules\Agents\Components\Webmcp\Tools\Search_Site_Content;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Markdown_Manual_Content;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use Elementor\Modules\MarkdownRender\Module as Markdown_Render_Module;
use ElementorEditorTesting\Elementor_Test_Base;

require_once dirname( __DIR__, 3 ) . '/stubs/wc-stubs.php';

class Test_Woocommerce_Coming_Soon extends Elementor_Test_Base {

	const MODE_LIVE = 'live';
	const MODE_SITE = 'site';
	const MODE_STORE = 'store';

	private Markdown_Endpoint $endpoint;

	private Content_Generator $generator;

	private Agent_Ready_Settings $settings;

	private int $page_id;

	private int $shop_id;

	private int $product_id;

	private string $original_request_uri;

	public function setUp(): void {
		parent::setUp();

		global $mock_wc_shop_page_id;

		$this->original_request_uri = $_SERVER['REQUEST_URI'] ?? '/';
		$this->set_permalink_structure( '/%postname%/' );
		register_post_type( 'product', [ 'public' => true ] );
		add_filter( 'elementor/agents/llms_txt/post_types', static fn( array $post_types ) => $post_types + [ 'product' => 'Products' ] );

		$this->page_id    = $this->create_published_post( 'page', 'About Page' );
		$this->shop_id    = $this->create_published_post( 'page', 'Shop Page' );
		$this->product_id = $this->create_published_post( 'product', 'Secret Product' );

		$mock_wc_shop_page_id = $this->shop_id;

		delete_option( Agent_Ready_Settings::OPTION );
		$this->generator = new Content_Generator( new Prompt_Injection_Sanitizer() );
		$this->settings  = new Agent_Ready_Settings( $this->generator );
		$this->settings->ensure_option_exists();
		$this->settings->activate();
		$this->endpoint = new Markdown_Endpoint( $this->settings, new Markdown_Manual_Content( $this->generator ) );
	}

	public function tearDown(): void {
		global $mock_wc_shop_page_id;

		$mock_wc_shop_page_id   = null;
		$_SERVER['REQUEST_URI'] = $this->original_request_uri;
		unset( $_SERVER['HTTP_ACCEPT'] );
		unregister_post_type( 'product' );
		delete_option( 'woocommerce_coming_soon' );
		delete_option( 'woocommerce_store_pages_only' );
		delete_option( Agent_Ready_Settings::OPTION );

		parent::tearDown();
	}

	public function visibility_provider(): array {
		return [
			'live shop page'           => [ self::MODE_LIVE, 'shop_id', false ],
			'whole site, content page' => [ self::MODE_SITE, 'page_id', true ],
			'store only, shop page'    => [ self::MODE_STORE, 'shop_id', true ],
			'store only, content page' => [ self::MODE_STORE, 'page_id', false ],
		];
	}

	/**
	 * @dataProvider visibility_provider
	 */
	public function test_markdown_negotiation( string $mode, string $target, bool $is_hidden ) {
		// Arrange
		$this->set_coming_soon_mode( $mode );
		$this->go_to( get_permalink( $this->$target ) );
		$_SERVER['HTTP_ACCEPT'] = 'text/markdown';
		$reached                = false;
		add_filter( 'elementor/markdown/should_serve', static function () use ( &$reached ) {
			$reached = true;
			return false;
		}, 100 );

		// Act
		( new Markdown_Render_Module() )->maybe_serve_markdown();

		// Assert
		$this->assertSame( ! $is_hidden, $reached );
	}

	/**
	 * @dataProvider visibility_provider
	 */
	public function test_markdown_negotiation_fallback( string $mode, string $target, bool $is_hidden ) {
		// Arrange
		$this->set_coming_soon_mode( $mode );
		$this->go_to( get_permalink( $this->$target ) );
		$_SERVER['HTTP_ACCEPT'] = 'text/markdown';

		// Act & Assert
		$this->assert_endpoint_serves( ! $is_hidden, fn() => $this->endpoint->on_markdown_request_fallback() );
	}

	/**
	 * @dataProvider visibility_provider
	 */
	public function test_md_url( string $mode, string $target, bool $is_hidden ) {
		// Arrange
		$this->set_coming_soon_mode( $mode );
		$_SERVER['REQUEST_URI'] = '/' . get_post( $this->$target )->post_name . '.md';
		$this->endpoint->on_parse_request( new \WP() );

		// Act & Assert
		$this->assert_endpoint_serves( ! $is_hidden, fn() => $this->endpoint->on_md_path_redirect() );
	}

	public function test_manager_bypasses_coming_soon_for_markdown() {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_SITE );
		$this->act_as_shop_manager();
		$this->go_to( get_permalink( $this->page_id ) );
		$_SERVER['HTTP_ACCEPT'] = 'text/markdown';

		// Act & Assert
		$this->assert_endpoint_serves( true, fn() => $this->endpoint->on_markdown_request_fallback() );
	}

	public function test_exclude_filter_bypasses_coming_soon_for_markdown() {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_SITE );
		add_filter( 'woocommerce_coming_soon_exclude', '__return_true' );
		$this->go_to( get_permalink( $this->page_id ) );
		$_SERVER['HTTP_ACCEPT'] = 'text/markdown';

		// Act & Assert
		$this->assert_endpoint_serves( true, fn() => $this->endpoint->on_markdown_request_fallback() );
	}

	public function llms_provider(): array {
		return [
			'live, llms.txt'            => [ self::MODE_LIVE, 'generate_llms_txt', [ 'About Page', 'Shop Page', 'Secret Product' ], [] ],
			'whole site, llms.txt'      => [ self::MODE_SITE, 'generate_llms_txt', [], [ 'About Page', 'Shop Page', 'Secret Product' ] ],
			'store only, llms.txt'      => [ self::MODE_STORE, 'generate_llms_txt', [ 'About Page' ], [ 'Shop Page', 'Secret Product' ] ],
			'live, llms-full.txt'       => [ self::MODE_LIVE, 'generate_llms_full_txt', [ 'About Page body', 'Shop Page body', 'Secret Product' ], [] ],
			'whole site, llms-full.txt' => [ self::MODE_SITE, 'generate_llms_full_txt', [], [ 'About Page', 'Shop Page', 'Secret Product' ] ],
			'store only, llms-full.txt' => [ self::MODE_STORE, 'generate_llms_full_txt', [ 'About Page body' ], [ 'Shop Page', 'Secret Product' ] ],
		];
	}

	/**
	 * @dataProvider llms_provider
	 */
	public function test_llms_files_ignore_current_user( string $mode, string $method, array $listed, array $omitted ) {
		// Arrange
		$this->set_coming_soon_mode( $mode );
		$this->act_as_shop_manager();

		// Act
		$output = $this->generator->$method();

		// Assert
		foreach ( $listed as $text ) {
			$this->assertStringContainsString( $text, $output );
		}

		foreach ( $omitted as $text ) {
			$this->assertStringNotContainsString( $text, $output );
		}
	}

	public function store_page_provider(): array {
		return [
			'cart'           => [ 'woocommerce_cart_page_id' ],
			'checkout'       => [ 'woocommerce_checkout_page_id' ],
			'terms'          => [ 'woocommerce_terms_page_id' ],
			'coming soon'    => [ 'woocommerce_coming_soon_page_id' ],
			'filtered pages' => [ 'woocommerce_store_pages' ],
			'extension page' => [ 'woocommerce_is_extension_store_page' ],
		];
	}

	/**
	 * @dataProvider store_page_provider
	 */
	public function test_store_pages_are_hidden_in_store_only_mode( string $source ) {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_STORE );
		$this->mark_as_store_page( $source, $this->page_id );

		// Act
		$output = $this->generator->generate_llms_txt();

		// Assert
		$this->assertStringNotContainsString( 'About Page', $output );
	}

	/**
	 * @dataProvider visibility_provider
	 */
	public function test_webmcp_read_and_search( string $mode, string $target, bool $is_hidden ) {
		// Arrange
		$this->set_coming_soon_mode( $mode );
		$post    = get_post( $this->$target );
		$catalog = new Markdown_Content_Catalog( new Markdown_Manual_Content( $this->generator ) );
		$read    = new Read_Page_Content( $this->settings, $this->endpoint, new Prompt_Injection_Sanitizer() );
		$search  = new Search_Site_Content( $this->settings, $catalog, $this->generator, new Prompt_Injection_Sanitizer() );
		wp_set_current_user( 0 );

		// Act
		$read_result = $read->execute( [ 'id' => $post->ID ] );
		$found_ids   = wp_list_pluck( $search->execute( [ 'query' => $post->post_title ] )['results'], 'id' );

		// Assert
		$this->assertSame( $is_hidden, is_wp_error( $read_result ) );
		$this->assertSame( ! $is_hidden, in_array( $post->ID, $found_ids, true ) );
	}

	public function test_webmcp_site_structure_omits_hidden_pages() {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_STORE );
		$tool = new Get_Site_Structure( $this->generator, new Prompt_Injection_Sanitizer() );
		wp_set_current_user( 0 );

		// Act
		$titles = wp_list_pluck( $tool->execute()['navigation'][0]['items'], 'title' );

		// Assert
		$this->assertContains( 'About Page', $titles );
		$this->assertNotContains( 'Shop Page', $titles );
	}

	public function test_representative_queries_omit_hidden_pages() {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_STORE );
		$builder = new Representative_Queries_Builder();

		// Act
		$queries = implode( "\n", $builder->build_queries_for_site() );

		// Assert
		$this->assertStringContainsString( 'About Page', $queries );
		$this->assertStringNotContainsString( 'Shop Page', $queries );
	}

	public function test_llms_txt_omits_woocommerce_guidance_while_coming_soon() {
		// Arrange
		$this->set_coming_soon_mode( self::MODE_STORE );
		$guidance = $this->createMock( Woocommerce_Llms_Guidance::class );
		$guidance->method( 'get_section' )->willReturn( '## Agentic capabilities' );
		$generator = new Content_Generator( new Prompt_Injection_Sanitizer(), $guidance );

		// Act
		$output = $generator->generate_llms_txt();

		// Assert
		$this->assertStringNotContainsString( '## Agentic capabilities', $output );
	}

	public function test_llms_txt_intro_omits_hidden_front_page_excerpt() {
		// Arrange
		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $this->page_id );
		$this->set_coming_soon_mode( self::MODE_SITE );

		// Act
		$output = $this->generator->generate_llms_txt();

		// Assert
		$this->assertStringNotContainsString( 'About Page excerpt', $output );
	}

	private function act_as_shop_manager(): void {
		$this->act_as_admin();
		wp_get_current_user()->add_cap( 'manage_woocommerce' );
	}

	private function mark_as_store_page( string $source, int $post_id ): void {
		if ( 'woocommerce_store_pages' === $source ) {
			add_filter( $source, static fn( array $pages ) => $pages + [ 'custom' => $post_id ] );
			return;
		}

		if ( 'woocommerce_is_extension_store_page' === $source ) {
			add_filter( $source, static fn( $is_store_page, $url ) => get_permalink( $post_id ) === $url, 10, 2 );
			return;
		}

		update_option( $source, $post_id );
	}

	private function create_published_post( string $post_type, string $title ): int {
		return $this->factory()->post->create( [
			'post_type'    => $post_type,
			'post_status'  => 'publish',
			'post_title'   => $title,
			'post_content' => $title . ' body with enough characters for extraction.',
			'post_excerpt' => $title . ' excerpt',
		] );
	}

	private function set_coming_soon_mode( string $mode ): void {
		update_option( 'woocommerce_coming_soon', self::MODE_LIVE === $mode ? 'no' : 'yes' );
		update_option( 'woocommerce_store_pages_only', self::MODE_STORE === $mode ? 'yes' : 'no' );
	}

	private function assert_endpoint_serves( bool $expected, callable $handler ): void {
		$marker = 'markdown build reached';
		add_filter( 'the_title', static function () use ( $marker ) {
			throw new \RuntimeException( $marker );
		} );
		$served = false;

		ob_start();

		try {
			$handler();
		} catch ( \RuntimeException $exception ) {
			$served = $marker === $exception->getMessage();
		}

		$output = ob_get_clean();
		remove_all_filters( 'the_title' );

		$this->assertSame( $expected, $served );
		$this->assertSame( '', $output );
	}
}
