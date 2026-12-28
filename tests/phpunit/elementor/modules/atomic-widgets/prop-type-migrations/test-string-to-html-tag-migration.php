<?php

namespace Elementor\Testing\Modules\AtomicWidgets\PropTypeMigrations;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migration_Interpreter;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group prop-type-migrations
 */
class Test_String_To_Html_Tag_Migration extends TestCase {

	/**
	 * The container tags of versions before the heading, paragraph and inline tags (4.4 and earlier).
	 */
	const PREVIOUS_TAGS = [ 'div', 'header', 'section', 'article', 'aside', 'footer', 'a', 'button', 'main', 'nav' ];

	private array $migration;

	public function setUp(): void {
		$path = dirname( __DIR__, 6 ) . '/migrations/operations/string-to-html-tag.json';
		$this->migration = json_decode( file_get_contents( $path ), true );
	}

	public function test_manifest__registers_the_migration() {
		// Arrange
		$path = dirname( __DIR__, 6 ) . '/migrations/manifest.json';

		// Act
		$manifest = json_decode( file_get_contents( $path ), true );

		// Assert
		$this->assertSame( [
			'fromType' => 'string',
			'toType' => 'html-tag',
			'path' => 'operations/string-to-html-tag.json',
		], $manifest['propTypes']['string-to-html-tag'] );
	}

	public function test_up__changes_type_and_keeps_value() {
		// Arrange
		$data = [
			'$$type' => 'string',
			'value' => 'section',
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'up' );

		// Assert
		$this->assertSame( [ '$$type' => 'html-tag', 'value' => 'section' ], $result );
	}

	/**
	 * @dataProvider previous_tags_data_provider
	 */
	public function test_down__keeps_tags_supported_by_older_versions( string $tag ) {
		// Arrange
		$data = [
			'$$type' => 'html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => $tag ], $result );
	}

	/**
	 * @dataProvider new_tags_data_provider
	 */
	public function test_down__turns_new_tags_into_div( string $tag ) {
		// Arrange
		$data = [
			'$$type' => 'html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => 'div' ], $result );
	}

	/**
	 * @dataProvider all_tags_data_provider
	 */
	public function test_down__result_is_valid_for_the_previous_schema( string $tag ) {
		// Arrange
		$previous_prop_type = String_Prop_Type::make()->enum( self::PREVIOUS_TAGS );
		$data = [
			'$$type' => 'html-tag',
			'value' => $tag,
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertTrue( $previous_prop_type->validate( $result ) );
	}

	public function previous_tags_data_provider(): array {
		return $this->to_data_provider( self::PREVIOUS_TAGS );
	}

	public function new_tags_data_provider(): array {
		return $this->to_data_provider( [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'span' ] );
	}

	public function all_tags_data_provider(): array {
		return array_merge( $this->previous_tags_data_provider(), $this->new_tags_data_provider() );
	}

	private function to_data_provider( array $tags ): array {
		$cases = [];

		foreach ( $tags as $tag ) {
			$cases[ $tag ] = [ $tag ];
		}

		return $cases;
	}
}
