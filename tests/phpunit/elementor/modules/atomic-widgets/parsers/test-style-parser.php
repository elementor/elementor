<?php
namespace Elementor\Tests\Phpunit\Elementor\Modules\AtomicWidgets\Parsers;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\AtomicWidgets\Parsers\Style_Parser;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Utils;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Style_Parser extends Elementor_Test_Base {
	private Style_Parser $parser;

	public function setUp(): void {
		parent::setUp();

		$this->parser = Style_Parser::make( [] );
	}

	public function test_parse__valid_style_is_validated_successfully() {
        // Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => 'desktop',
					],
					'props' => [
						'color' => [
                            'value' => '#000000',
                        ]
					],
				],
			],
		];

        // Act.
		$result = $this->parser->parse( $style );

        // Assert.
        $this->assertTrue( $result->is_valid() );
        $this->assertCount( 0, $result->errors()->all() );
	}

	public function test_parse__missing_style_id_fails_validation() {
        // Arrange.
		$style = [
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
		$this->assert_parse_result_invalid( $result, [ 'id' ] );
	}

	public function test_parse__invalid_style_type_fails_validation() {
        // Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'invalid-type',
			'label' => 'test-style',
			'variants' => [],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
        $this->assert_parse_result_invalid( $result, [ 'type' ] );
	}

	public function test_parse__missing_style_label_fails_validation() {
        // Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'variants' => [],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
		$this->assert_parse_result_invalid( $result, [ 'label' ] );
	}

	public function test_parse__invalid_variants_fails_validation() {
        // Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => 'not-an-array',
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
		$this->assert_parse_result_invalid( $result, [ 'variants' ] );
	}

	public function test_parse__missing_meta_fails_validation() {
		// Arrange.
        $style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'props' => [],
					'meta' => null,
				],
			],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
		$this->assert_parse_result_invalid( $result, [ 'meta' ] );
	}

	public function test_parse__invalid_meta_state_fails_validation() {
		// Arrange.
        $style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => 'invalid-state',
						'breakpoint' => 'desktop',
					],
					'props' => [],
				],
			],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
		$this->assert_parse_result_invalid( $result, [ 'meta.state' ] );
	}

	public function test_parse__invalid_meta_breakpoint_fails_validation() {
		// Arrange.
        $style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => null,
					],
					'props' => [],
				],
			],
		];

        // Act.
        $result = $this->parser->parse( $style );

        // Assert.
        $this->assert_parse_result_invalid ( $result, [ 'meta.breakpoint' ] );
	}

	public function test_parse__validates_and_sanitizes() {
		// Arrange.
        $style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => 'desktop',
					],
					'props' => [
						'color' => [
                            '$$type' => 'color',
                            'value' => '#000000',
                        ]
					],
				],
			],
		];

        // Act.
		$result = $this->parser->parse( $style );
		$parsed = $result->unwrap();

        // Assert.
		$this->assertTrue( $result->is_valid() );

		$this->assertEquals( 'test-style', $parsed['id'] );
		$this->assertEquals( 'test-style', $parsed['label'] );
		$this->assertEquals( 'class', $parsed['type'] );
	}

	public function test_parse__label_too_long_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => str_repeat('a', 51), // 51 characters
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_too_long', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_too_short_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'a',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_too_short', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_with_reserved_name_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'container',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('reserved_class_name', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_starting_with_number_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => '1test',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_starts_with_digit', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_with_spaces_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test class',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_contains_spaces', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_with_invalid_chars_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test@class',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_invalid_chars', $result->errors()->all()[0]['error']);
	}

	public function test_parse__label_with_double_hyphen_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => '--test-class',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_double_hyphen', $result->errors()->all()[0]['error']);
	}

	public function test_parse__sanitizes_custom_css_security_vectors_without_validation_errors() {
		// Arrange.
		$modern_css = '&:has(> .child):hover { color: red; } @supports (width < 100px) { display: block; }';
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => 'desktop',
					],
					'props' => [],
					'custom_css' => [
						'raw' => Utils::encode_string( $modern_css . ' background: url(javascript:alert(1));' ),
					],
				],
			],
		];

		// Act.
		$result = $this->parser->parse( $style );
		$parsed = $result->unwrap();
		$sanitized = Utils::decode_string( $parsed['variants'][0]['custom_css']['raw'] );

		// Assert.
		$this->assertTrue( $result->is_valid() );
		$this->assertStringContainsString( '&:has(> .child):hover', $sanitized );
		$this->assertStringContainsString( '@supports (width < 100px)', $sanitized );
		$this->assertStringNotContainsString( 'javascript:', strtolower( $sanitized ) );
	}

	public function test_parse__drops_custom_css_when_raw_is_invalid_base64() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => 'desktop',
					],
					'props' => [],
					'custom_css' => [
						'raw' => '!!!not-base64!!!',
					],
				],
			],
		];

		// Act.
		$result = $this->parser->parse( $style );
		$parsed = $result->unwrap();

		// Assert.
		$this->assertTrue( $result->is_valid() );
		$this->assertNull( $parsed['variants'][0]['custom_css'] );
	}

	public function test_parse__label_starting_with_hyphen_digit_fails_validation() {
		// Arrange.
		$style = [
			'id' => 'test-style',
			'type' => 'class',
			'label' => '-1test',
			'variants' => [],
		];

		// Act.
		$result = $this->parser->parse($style);

		// Assert.
		$this->assert_parse_result_invalid($result, ['label']);
		$this->assertEquals('class_name_starts_with_hyphen_digit', $result->errors()->all()[0]['error']);
	}

	public function test_parse__drops_invalid_props_and_keeps_the_rest_of_the_style() {
		// Arrange.
		$parser = Style_Parser::make( $this->get_enum_schema() );

		// Act.
		$result = $parser->parse( $this->get_style_with_unknown_enum_value() );
		$parsed = $result->unwrap();

		// Assert.
		$this->assertTrue( $result->is_valid() );
		$this->assertSame( [ 'text-transform' => [ '$$type' => 'string', 'value' => 'uppercase' ] ], $parsed['variants'][0]['props'] );
	}

	public function test_parse__strict_props_reports_invalid_props() {
		// Arrange.
		$parser = Style_Parser::make( $this->get_enum_schema() )->with_strict_props();

		// Act.
		$result = $parser->parse( $this->get_style_with_unknown_enum_value() );

		// Assert.
		$this->assert_parse_result_invalid( $result, [ 'variants[0].cursor' ] );
	}

	private function get_enum_schema(): array {
		return [
			'cursor' => String_Prop_Type::make()->enum( [ 'pointer' ] ),
			'text-transform' => String_Prop_Type::make()->enum( [ 'uppercase' ] ),
		];
	}

	private function get_style_with_unknown_enum_value(): array {
		return [
			'id' => 'test-style',
			'type' => 'class',
			'label' => 'test-style',
			'variants' => [
				[
					'meta' => [
						'state' => null,
						'breakpoint' => 'desktop',
					],
					'props' => [
						'cursor' => [ '$$type' => 'string', 'value' => 'grab' ],
						'text-transform' => [ '$$type' => 'string', 'value' => 'uppercase' ],
					],
				],
			],
		];
	}

    private function assert_parse_result_invalid( Parse_Result $result, array $errors ) {
        $this->assertFalse( $result->is_valid() );

        $this->assertEquals( $errors, array_map( fn ( $error ) => $error['key'],
        $result->errors()->all() ) );
    }
}
