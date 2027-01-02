<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Classes\Request_Path;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Request_Path extends Elementor_Test_Base {

	private string $original_request_uri;
	private string $original_home;

	public function setUp(): void {
		parent::setUp();

		$this->original_request_uri = $_SERVER['REQUEST_URI'] ?? '/';
		$this->original_home        = (string) get_option( 'home' );
	}

	public function tearDown(): void {
		$_SERVER['REQUEST_URI'] = $this->original_request_uri;

		remove_all_filters( 'home_url' );
		update_option( 'home', $this->original_home );

		parent::tearDown();
	}

	public function test_matches__root_install_matches_llms_txt() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/llms.txt';

		// Act & Assert
		$this->assertTrue( Request_Path::matches( 'llms.txt' ) );
	}

	public function test_matches__root_install_does_not_match_unrelated_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/not-llms.txt';

		// Act & Assert
		$this->assertFalse( Request_Path::matches( 'llms.txt' ) );
	}

	/**
	 * @dataProvider subdirectory_home_provider
	 */
	public function test_matches__subdirectory_install( string $request_uri, string $filename, bool $expected ) {
		// Arrange
		update_option( 'home', 'http://example.com/blog' );

		$_SERVER['REQUEST_URI'] = $request_uri;

		// Act
		$result = Request_Path::matches( $filename );

		// Assert
		$this->assertSame( $expected, $result );
	}

	public function subdirectory_home_provider(): array {
		return [
			'matches llms.txt under home path'            => [ '/blog/llms.txt', 'llms.txt', true ],
			'matches llms-full.txt under home path'       => [ '/blog/llms-full.txt', 'llms-full.txt', true ],
			'matches with trailing slash'                 => [ '/blog/llms.txt/', 'llms.txt', true ],
			'matches with query string'                   => [ '/blog/llms.txt?foo=bar', 'llms.txt', true ],
			'rejects prefix without segment boundary'      => [ '/blogllms.txt', 'llms.txt', false ],
			'rejects prefix without segment boundary, full' => [ '/blogllms-full.txt', 'llms-full.txt', false ],
			'rejects sibling segment sharing the prefix'   => [ '/blogging/llms.txt', 'llms.txt', false ],
			'rejects nested path under home path'          => [ '/blog/nested/llms.txt', 'llms.txt', false ],
			'rejects root path while home is a subdirectory' => [ '/llms.txt', 'llms.txt', false ],
			'rejects the home path itself'                 => [ '/blog', 'llms.txt', false ],
		];
	}

	public function test_matches__decodes_percent_encoded_path() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/%D7%A9%D7%9C%D7%95%D7%9D/llms.txt';

		// Act
		$result = Request_Path::matches( 'שלום/llms.txt' );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_matches__percent_encoded_filename() {
		// Arrange
		$_SERVER['REQUEST_URI'] = '/llms%2Etxt';

		// Act
		$result = Request_Path::matches( 'llms.txt' );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_matches__rejects_blogpost_on_blog_install() {
		// Arrange
		update_option( 'home', 'http://example.com/blog' );

		$_SERVER['REQUEST_URI'] = '/blogpost.txt';

		// Act
		$result = Request_Path::matches( 'post.txt' );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_matches__subdirectory_with_encoded_slug() {
		// Arrange
		update_option( 'home', 'http://example.com/blog' );

		$_SERVER['REQUEST_URI'] = '/blog/%D7%A9%D7%9C%D7%95%D7%9D.txt';

		// Act
		$result = Request_Path::matches( 'שלום.txt' );

		// Assert
		$this->assertTrue( $result );
	}

	/**
	 * @dataProvider filtered_language_directory_provider
	 */
	public function test_matches__filtered_language_directory_allows_root_and_prefixed( string $request_uri, string $filename, bool $expected, string $filtered_home_url = 'http://example.com/de' ) {
		// Arrange
		add_filter( 'home_url', static function () use ( $filtered_home_url ) {
			return $filtered_home_url;
		} );

		$_SERVER['REQUEST_URI'] = $request_uri;

		// Act
		$result = Request_Path::matches( $filename );

		// Assert
		$this->assertSame( $expected, $result );
	}

	public function filtered_language_directory_provider(): array {
		return [
			'root llms.txt resolves'                     => [ '/llms.txt', 'llms.txt', true ],
			'prefixed llms.txt resolves'                 => [ '/de/llms.txt', 'llms.txt', true ],
			'prefixed llms.txt with trailing slash home' => [ '/de/llms.txt', 'llms.txt', true, 'http://example.com/de/' ],
			'root openapi.json resolves'                 => [ '/openapi.json', 'openapi.json', true ],
			'prefixed openapi.json resolves'             => [ '/de/openapi.json', 'openapi.json', true ],
			'root ard.json resolves'                     => [ '/.well-known/ard.json', '.well-known/ard.json', true ],
			'prefixed ard.json resolves'                 => [ '/de/.well-known/ard.json', '.well-known/ard.json', true ],
			'unrelated path does not match'              => [ '/other/llms.txt', 'llms.txt', false ],
		];
	}

	public function test_matches__subdirectory_install_with_language_directory_rejects_root() {
		// Arrange
		update_option( 'home', 'http://example.com/blog' );
		add_filter( 'home_url', static function () {
			return 'http://example.com/blog/de';
		} );

		// Act & Assert
		$_SERVER['REQUEST_URI'] = '/blog/llms.txt';
		$this->assertTrue( Request_Path::matches( 'llms.txt' ) );

		$_SERVER['REQUEST_URI'] = '/blog/de/llms.txt';
		$this->assertTrue( Request_Path::matches( 'llms.txt' ) );

		$_SERVER['REQUEST_URI'] = '/llms.txt';
		$this->assertFalse( Request_Path::matches( 'llms.txt' ) );

		$_SERVER['REQUEST_URI'] = '/de/llms.txt';
		$this->assertFalse( Request_Path::matches( 'llms.txt' ) );
	}
}
