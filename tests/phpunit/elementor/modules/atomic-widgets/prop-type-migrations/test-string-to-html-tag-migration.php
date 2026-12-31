<?php

namespace Elementor\Testing\Modules\AtomicWidgets\PropTypeMigrations;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migration_Interpreter;
use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group prop-type-migrations
 */
class Test_String_To_Html_Tag_Migration extends TestCase {

	private const LEGACY_CONTAINER_TAGS = [ 'div', 'header', 'section', 'article', 'aside', 'footer', 'a', 'button' ];

	private array $container_migration;

	public function setUp(): void {
		$path = dirname( __DIR__, 6 ) . '/migrations/operations/string-to-html-tag.json';
		$this->container_migration = json_decode( file_get_contents( $path ), true );
	}

	public function test_container_up__changes_type_and_keeps_value() {
		// Arrange
		$data = [
			'$$type' => 'string',
			'value' => 'section',
		];

		// Act
		$result = Migration_Interpreter::run( $this->container_migration, $data, 'up' );

		// Assert
		$this->assertSame( [ '$$type' => 'html-tag', 'value' => 'section' ], $result );
	}

	/**
	 * @dataProvider legacy_container_tags_data_provider
	 */
	public function test_container_down__keeps_tags_supported_by_older_versions( string $tag ) {
		// Arrange
		$data = [
			'$$type' => 'html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->container_migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => $tag ], $result );
	}

	/**
	 * @dataProvider newer_container_tags_data_provider
	 */
	public function test_container_down__falls_back_newer_and_future_tags_to_div( string $tag ) {
		// Arrange
		$previous_prop_type = String_Prop_Type::make()->enum( self::LEGACY_CONTAINER_TAGS );
		$data = [
			'$$type' => 'html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->container_migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => 'div' ], $result );
		$this->assertTrue( $previous_prop_type->validate( $result ) );
	}

	public function test_prop_type__accepts_and_normalizes_legacy_string_values() {
		// Arrange
		$container_prop = Html_Tag_Prop_Type::make()->enum( [ 'div', 'h2', 'span' ] );
		$legacy_value = String_Prop_Type::generate( 'span' );

		// Act & Assert
		$this->assertTrue( $container_prop->validate( $legacy_value ) );
		$this->assertSame( Html_Tag_Prop_Type::generate( 'span' ), $container_prop->sanitize( $legacy_value ) );
	}

	public function legacy_container_tags_data_provider(): array {
		return array_combine(
			self::LEGACY_CONTAINER_TAGS,
			array_map( fn( $tag ) => [ $tag ], self::LEGACY_CONTAINER_TAGS )
		);
	}

	public function newer_container_tags_data_provider(): array {
		$tags = [ 'main', 'nav', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span', 'p', 'future-tag' ];

		return array_combine(
			$tags,
			array_map( fn( $tag ) => [ $tag ], $tags )
		);
	}
}
