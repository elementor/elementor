<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Modules\Mcp\Abilities\Utils\Style_Label_Validator;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Style_Label_Validator extends TestCase {

	public function valid_class_labels(): array {
		return [
			'component' => [ 'card' ],
			'part' => [ 'card-title' ],
			'variant' => [ 'button--primary' ],
			'utility' => [ 'u-gap-md' ],
			'underscore' => [ 'hero_title' ],
			'uppercase' => [ 'Hero' ],
			'dup prefix' => [ 'DUP_button' ],
			'fifty characters' => [ str_repeat( 'a', 50 ) ],
		];
	}

	/**
	 * @dataProvider valid_class_labels
	 */
	public function test_get_class_label_error__accepts_valid_labels( string $label ) {
		// Act & Assert.
		$this->assertNull( Style_Label_Validator::get_class_label_error( $label ) );
	}

	public function invalid_class_labels(): array {
		return [
			'space' => [ 'Button Primary', 'button-primary' ],
			'leading digit' => [ '2col', 'col' ],
			'custom property prefix' => [ '--brand', 'brand' ],
			'hyphen then digit' => [ '-1st', 'st' ],
			'special characters' => [ 'card.title', 'card-title' ],
			'reserved' => [ 'container', 'u-container' ],
			'too long' => [ str_repeat( 'a', 51 ), str_repeat( 'a', 50 ) ],
		];
	}

	/**
	 * @dataProvider invalid_class_labels
	 */
	public function test_get_class_label_error__rejects_and_suggests_a_valid_label( string $label, string $suggestion ) {
		// Act.
		$error = Style_Label_Validator::get_class_label_error( $label );

		// Assert.
		$this->assertIsString( $error );
		$this->assertStringContainsString( 'Try "' . $suggestion . '"', $error );
		$this->assertNull( Style_Label_Validator::get_class_label_error( $suggestion ) );
	}

	public function test_get_class_label_error__omits_suggestion_when_nothing_is_left() {
		// Act.
		$error = Style_Label_Validator::get_class_label_error( '123' );

		// Assert.
		$this->assertIsString( $error );
		$this->assertStringNotContainsString( 'Try', $error );
	}

	public function test_get_variable_label_error__accepts_valid_labels() {
		// Act & Assert.
		$this->assertNull( Style_Label_Validator::get_variable_label_error( 'color-primary' ) );
		$this->assertNull( Style_Label_Validator::get_variable_label_error( '2xl' ) );
		$this->assertNull( Style_Label_Validator::get_variable_label_error( 'Font_Body' ) );
	}

	public function invalid_variable_labels(): array {
		return [
			'space' => [ 'color primary', 'Try "color-primary"' ],
			'only special characters' => [ '--', 'at least one letter or digit' ],
			'too long' => [ str_repeat( 'a', 51 ), 'up to 50 characters' ],
		];
	}

	/**
	 * @dataProvider invalid_variable_labels
	 */
	public function test_get_variable_label_error__rejects_invalid_labels( string $label, string $expected ) {
		// Act.
		$error = Style_Label_Validator::get_variable_label_error( $label );

		// Assert.
		$this->assertIsString( $error );
		$this->assertStringContainsString( $expected, $error );
	}
}
