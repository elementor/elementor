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
class Test_String_To_Cursor_Migration extends TestCase {

	private array $migration;

	public function setUp(): void {
		$path = dirname( __DIR__, 6 ) . '/migrations/operations/string-to-cursor.json';
		$this->migration = json_decode( file_get_contents( $path ), true );
	}

	public function test_up__changes_type_and_keeps_value() {
		// Arrange
		$data = [
			'$$type' => 'string',
			'value' => 'pointer',
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'up' );

		// Assert
		$this->assertSame( [ '$$type' => 'cursor', 'value' => 'pointer' ], $result );
	}

	public function test_down__keeps_value_supported_by_older_versions() {
		// Arrange
		$data = [
			'$$type' => 'cursor',
			'value' => 'pointer',
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => 'pointer' ], $result );
	}

	public function test_down__clears_value_unsupported_by_older_versions() {
		// Arrange
		$data = [
			'$$type' => 'cursor',
			'value' => 'grab',
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertSame( [ '$$type' => 'string', 'value' => '' ], $result );
	}

	/**
	 * @dataProvider cursor_values_data_provider
	 */
	public function test_down__result_is_valid_for_the_previous_schema( string $value ) {
		// Arrange
		$previous_prop_type = String_Prop_Type::make()->enum( [ 'pointer' ] );
		$data = [
			'$$type' => 'cursor',
			'value' => $value,
		];

		// Act
		$result = Migration_Interpreter::run( $this->migration, $data, 'down' );

		// Assert
		$this->assertTrue( $previous_prop_type->validate( $result ) );
	}

	public function cursor_values_data_provider(): array {
		return [
			'supported value' => [ 'pointer' ],
			'unsupported value' => [ 'grab' ],
		];
	}
}
