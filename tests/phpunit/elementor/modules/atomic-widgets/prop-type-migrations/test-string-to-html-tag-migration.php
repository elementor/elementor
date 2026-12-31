<?php

namespace Elementor\Testing\Modules\AtomicWidgets\PropTypeMigrations;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migration_Interpreter;
use Elementor\Modules\AtomicWidgets\PropTypes\Heading_Html_Tag_Prop_Type;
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
	private const LEGACY_HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

	private array $container_migration;
	private array $heading_migration;

	public function setUp(): void {
		$operations_dir = dirname( __DIR__, 6 ) . '/migrations/operations';
		$this->container_migration = json_decode( file_get_contents( $operations_dir . '/string-to-html-tag.json' ), true );
		$this->heading_migration = json_decode( file_get_contents( $operations_dir . '/string-to-heading-html-tag.json' ), true );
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

	public function test_heading_up__changes_type_and_keeps_value() {
		// Arrange
		$data = [
			'$$type' => 'string',
			'value' => 'h3',
		];

		// Act
		$result = Migration_Interpreter::run( $this->heading_migration, $data, 'up' );

		// Assert
		$this->assertSame( [ '$$type' => 'heading-html-tag', 'value' => 'h3' ], $result );
	}

	/**
	 * @dataProvider legacy_heading_tags_data_provider
	 */
	public function test_heading_down__keeps_tags_supported_by_older_versions( string $tag ) {
		// Arrange
		$data = [
			'$$type' => 'heading-html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->heading_migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => $tag ], $result );
	}

	/**
	 * @dataProvider newer_heading_tags_data_provider
	 */
	public function test_heading_down__falls_back_span_and_future_tags_to_h2( string $tag ) {
		// Arrange
		$previous_prop_type = String_Prop_Type::make()->enum( self::LEGACY_HEADING_TAGS );
		$data = [
			'$$type' => 'heading-html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->heading_migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => 'h2' ], $result );
		$this->assertTrue( $previous_prop_type->validate( $result ) );
	}

	public function test_prop_types__accept_and_normalize_legacy_string_values() {
		// Arrange
		$container_prop = Html_Tag_Prop_Type::make()->enum( [ 'div', 'h2', 'span' ] );
		$heading_prop = Heading_Html_Tag_Prop_Type::make()->enum( [ 'h1', 'h2', 'span' ] );
		$legacy_value = String_Prop_Type::generate( 'span' );

		// Act & Assert
		$this->assertTrue( $container_prop->validate( $legacy_value ) );
		$this->assertSame( Html_Tag_Prop_Type::generate( 'span' ), $container_prop->sanitize( $legacy_value ) );

		$this->assertTrue( $heading_prop->validate( $legacy_value ) );
		$this->assertSame( Heading_Html_Tag_Prop_Type::generate( 'span' ), $heading_prop->sanitize( $legacy_value ) );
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

	public function legacy_heading_tags_data_provider(): array {
		return array_combine(
			self::LEGACY_HEADING_TAGS,
			array_map( fn( $tag ) => [ $tag ], self::LEGACY_HEADING_TAGS )
		);
	}

	public function newer_heading_tags_data_provider(): array {
		$tags = [ 'span', 'p', 'future-tag' ];

		return array_combine(
			$tags,
			array_map( fn( $tag ) => [ $tag ], $tags )
		);
	}
}
