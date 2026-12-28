<?php

use Elementor\Modules\Interactions\Props\Animation_Preset_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Option_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Options_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Params_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Props\Code_Prop_Type;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Code_Effect_Prop_Types
 */
class Test_Code_Effect_Prop_Types extends TestCase {
	use Interactions_Utils;

	private const OPTIONS_COUNT_ABOVE_LIMIT = Code_Effect_Options_Prop_Type::MAX_OPTIONS + 1;
	private const NAME_LENGTH_LIMIT = Code_Effect_Option_Prop_Type::MAX_NAME_LENGTH;
	private const PARAMS_LIMIT = Code_Effect_Params_Prop_Type::MAX_PARAMS;
	private const LABEL_LENGTH_LIMIT = Code_Effect_Param_Prop_Type::MAX_LABEL_LENGTH;
	private const TEXT_LENGTH_LIMIT = Code_Effect_Param_Prop_Type::MAX_TEXT_LENGTH;
	private const SELECT_OPTIONS_LIMIT = Code_Effect_Param_Prop_Type::MAX_SELECT_OPTIONS;

	private function options( int $count ): array {
		return array_fill( 0, $count, $this->create_code_effect_option() );
	}

	private function params_with_unique_keys( int $count ): array {
		return array_map(
			fn( $index ) => $this->create_code_effect_param( [ 'key' => [ '$$type' => 'string', 'value' => 'param' . $index ] ] ),
			range( 1, $count )
		);
	}

	private function params_prop( array $params ): array {
		return [
			'$$type' => 'code-effect-params',
			'value' => $params,
		];
	}

	private function size_overrides( array $overrides = [] ): array {
		return array_merge( [
			'control' => $this->string_prop( 'size' ),
			'value' => [ '$$type' => 'size', 'value' => [ 'size' => 600, 'unit' => 'ms' ] ],
			'default' => [ '$$type' => 'size', 'value' => [ 'size' => 0, 'unit' => 'ms' ] ],
			'min' => [ '$$type' => 'number', 'value' => 0 ],
			'max' => [ '$$type' => 'number', 'value' => 2000 ],
			'units' => $this->string_array_prop( [ 'ms', 's' ] ),
		], $overrides );
	}

	private function number_overrides( array $overrides = [] ): array {
		return array_merge( [
			'key' => $this->string_prop( 'COLUMNS' ),
			'control' => $this->string_prop( 'number' ),
			'value' => [ '$$type' => 'number', 'value' => 4 ],
			'default' => [ '$$type' => 'number', 'value' => 3 ],
			'min' => [ '$$type' => 'number', 'value' => 1 ],
			'max' => [ '$$type' => 'number', 'value' => 12 ],
			'step' => [ '$$type' => 'number', 'value' => 1 ],
		], $overrides );
	}

	public function test_published_controls__hides_the_number_control_from_agents() {
		// Act.
		$published = Code_Effect_Param_Prop_Type::published_controls();

		// Assert.
		$this->assertNotContains( 'number', $published );
		$this->assertContains( 'number', Code_Effect_Param_Prop_Type::controls() );
	}

	private function string_prop( string $value ): array {
		return [
			'$$type' => 'string',
			'value' => $value,
		];
	}

	private function string_array_prop( array $values ): array {
		return [
			'$$type' => 'string-array',
			'value' => array_map( fn( $value ) => $this->string_prop( $value ), $values ),
		];
	}

	/**
	 * @dataProvider valid_options_counts
	 */
	public function test_validate__accepts_one_to_five_options( int $count ) {
		// Arrange.
		$effect = $this->create_code_effect( $this->options( $count ) );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $effect );

		// Assert.
		$this->assertTrue( $result );
	}

	public function valid_options_counts(): array {
		return [ [ 1 ], [ 2 ], [ Code_Effect_Options_Prop_Type::MAX_OPTIONS ] ];
	}

	/**
	 * @dataProvider invalid_options_counts
	 */
	public function test_validate__rejects_zero_or_more_than_five_options( int $count ) {
		// Arrange.
		$effect = $this->create_code_effect( $this->options( $count ) );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $effect );

		// Assert.
		$this->assertFalse( $result );
	}

	public function invalid_options_counts(): array {
		return [ [ 0 ], [ self::OPTIONS_COUNT_ABOVE_LIMIT ] ];
	}

	public function test_validate__accepts_a_missing_selected() {
		// Arrange.
		$effect = $this->create_code_effect( $this->options( 2 ) );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $effect );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_validate__accepts_the_last_option_as_selected() {
		// Arrange.
		$effect = $this->create_code_effect( $this->options( 3 ), 2 );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $effect );

		// Assert.
		$this->assertTrue( $result );
	}

	/**
	 * @dataProvider invalid_selected_values
	 */
	public function test_validate__rejects_an_invalid_selected( $selected ) {
		// Arrange.
		$effect = $this->create_code_effect( $this->options( 2 ), $selected );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $effect );

		// Assert.
		$this->assertFalse( $result );
	}

	public function invalid_selected_values(): array {
		return [
			'negative' => [ -1 ],
			'float' => [ 1.5 ],
			'numeric string' => [ '1' ],
			'equal to the option count' => [ 2 ],
			'above the option count' => [ 5 ],
		];
	}

	public function test_validate__rejects_an_option_without_a_name() {
		// Arrange.
		$option = $this->create_code_effect_option();
		unset( $option['value']['name'] );

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $this->create_code_effect( [ $option ] ) );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__rejects_a_multi_line_name() {
		// Arrange.
		$option = $this->create_code_effect_option( [ 'name' => $this->string_prop( "Line one\nLine two" ) ] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__rejects_a_name_over_the_limit() {
		// Arrange.
		$option = $this->create_code_effect_option( [ 'name' => $this->string_prop( str_repeat( 'a', self::NAME_LENGTH_LIMIT + 1 ) ) ] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__accepts_a_name_at_the_limit() {
		// Arrange.
		$option = $this->create_code_effect_option( [ 'name' => $this->string_prop( str_repeat( 'a', self::NAME_LENGTH_LIMIT ) ) ] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_validate__rejects_empty_code() {
		// Arrange.
		$option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => '' ] ] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__rejects_code_over_the_limit() {
		// Arrange.
		$code = [ '$$type' => 'code', 'value' => str_repeat( 'a', Code_Prop_Type::MAX_LENGTH + 1 ) ];

		// Act.
		$result = Code_Prop_Type::make()->validate( $code );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__accepts_multibyte_code_at_the_character_limit() {
		// Arrange.
		$code = [ '$$type' => 'code', 'value' => str_repeat( 'א', Code_Prop_Type::MAX_LENGTH ) ];

		// Act.
		$result = Code_Prop_Type::make()->validate( $code );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_validate__rejects_multibyte_code_over_the_character_limit() {
		// Arrange.
		$code = [ '$$type' => 'code', 'value' => str_repeat( 'א', Code_Prop_Type::MAX_LENGTH + 1 ) ];

		// Act.
		$result = Code_Prop_Type::make()->validate( $code );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_get_default__returns_null_so_animations_do_not_get_a_code_effect_by_default() {
		// Act.
		$default = Code_Effect_Prop_Type::make()->get_default();

		// Assert.
		$this->assertNull( $default );
	}

	public function test_validate__rejects_the_whole_effect_when_an_unselected_option_has_an_invalid_param() {
		// Arrange.
		$invalid_param = $this->create_code_effect_param( [ 'value' => $this->string_prop( 'wide' ) ] );
		$options = [
			$this->create_code_effect_option(),
			$this->create_code_effect_option( [], [ $invalid_param ] ),
		];

		// Act.
		$result = Code_Effect_Prop_Type::make()->validate( $this->create_code_effect( $options, 0 ) );

		// Assert.
		$this->assertFalse( $result );
	}

	/**
	 * @dataProvider invalid_params
	 */
	public function test_validate__rejects_an_invalid_param( array $overrides ) {
		// Arrange.
		$params = $this->params_prop( [ $this->create_code_effect_param( $overrides ) ] );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertFalse( $result );
	}

	public function invalid_params(): array {
		return [
			'value type does not match the control' => [ [ 'value' => $this->string_prop( 'wide' ) ] ],
			'default type does not match the control' => [ [ 'default' => [ '$$type' => 'boolean', 'value' => true ] ] ],
			'size above max' => [ [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 3, 'unit' => 'px' ] ] ] ],
			'size below min' => [ [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 0.5, 'unit' => 'px' ] ] ] ],
			'number control' => [ [ 'control' => $this->string_prop( 'number' ) ] ],
			'number control with a name off the list' => [ $this->number_overrides( [ 'key' => $this->string_prop( 'DURATION' ) ] ) ],
			'number control named after a duration count' => [ $this->number_overrides( [ 'key' => $this->string_prop( 'COUNT_DURATION' ) ] ) ],
			'number above max' => [ $this->number_overrides( [ 'value' => [ '$$type' => 'number', 'value' => 50 ] ] ) ],
			'decimal number with a whole step' => [ $this->number_overrides( [ 'value' => [ '$$type' => 'number', 'value' => 2.5 ] ] ) ],
			'number control with a size value' => [ $this->number_overrides( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 4, 'unit' => 'px' ] ] ] ) ],
			'size without units' => [ [ 'units' => $this->string_array_prop( [] ) ] ],
			'unknown control' => [ [ 'control' => $this->string_prop( 'dial' ) ] ],
			'invalid key' => [ [ 'key' => $this->string_prop( '1bad-key' ) ] ],
			'label over the limit' => [ [ 'label' => $this->string_prop( str_repeat( 'a', self::LABEL_LENGTH_LIMIT + 1 ) ) ] ],
			'multi-line label' => [ [ 'label' => $this->string_prop( "Line one\nLine two" ) ] ],
			'min above max' => [ [ 'min' => [ '$$type' => 'number', 'value' => 3 ], 'max' => [ '$$type' => 'number', 'value' => 2 ] ] ],
			'zero step' => [ [ 'step' => [ '$$type' => 'number', 'value' => 0 ] ] ],
			'negative step' => [ [ 'step' => [ '$$type' => 'number', 'value' => -0.1 ] ] ],
			'text value over the limit' => [ [
				'control' => $this->string_prop( 'text' ),
				'value' => $this->string_prop( str_repeat( 'a', self::TEXT_LENGTH_LIMIT + 1 ) ),
				'default' => $this->string_prop( 'a' ),
			] ],
			'select with too many options' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'option0' ),
				'default' => $this->string_prop( 'option0' ),
				'options' => $this->string_array_prop( array_map( fn( $index ) => 'option' . $index, range( 0, self::SELECT_OPTIONS_LIMIT ) ) ),
			] ],
			'select option over the limit' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'a' ),
				'default' => $this->string_prop( 'a' ),
				'options' => $this->string_array_prop( [ 'a', str_repeat( 'b', self::TEXT_LENGTH_LIMIT + 1 ) ] ),
			] ],
			'size above max' => [ $this->size_overrides( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 3000, 'unit' => 'ms' ] ] ] ) ],
			'size with a unit that is not allowed' => [ $this->size_overrides( [ 'value' => [ '$$type' => 'size', 'value' => [ 'size' => 1, 'unit' => 'px' ] ] ] ) ],
			'size value that is a plain number' => [ $this->size_overrides( [ 'value' => [ '$$type' => 'number', 'value' => 500 ] ] ) ],
			'units that are not supported' => [ $this->size_overrides( [ 'units' => $this->string_array_prop( [ 'ms', 'furlong' ] ) ] ) ],
			'select default not in options' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'a' ),
				'default' => $this->string_prop( 'c' ),
				'options' => $this->string_array_prop( [ 'a', 'b' ] ),
			] ],
			'select value not in options' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'c' ),
				'default' => $this->string_prop( 'a' ),
				'options' => $this->string_array_prop( [ 'a', 'b' ] ),
			] ],
		];
	}

	/**
	 * @dataProvider valid_params
	 */
	public function test_validate__accepts_a_param_matching_its_control( array $overrides ) {
		// Arrange.
		$params = $this->params_prop( [ $this->create_code_effect_param( $overrides ) ] );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertTrue( $result );
	}

	public function valid_params(): array {
		return [
			'unitless size within range' => [ [] ],
			'number with a listed name' => [ $this->number_overrides() ],
			'number with a lowercase listed name' => [ $this->number_overrides( [ 'key' => $this->string_prop( 'count' ) ] ) ],
			'number whose last word is listed' => [ $this->number_overrides( [ 'key' => $this->string_prop( 'DELAY_COUNT' ) ] ) ],
			'decimal number with a fractional step' => [ $this->number_overrides( [
				'key' => $this->string_prop( 'MASS' ),
				'step' => [ '$$type' => 'number', 'value' => 0.1 ],
				'value' => [ '$$type' => 'number', 'value' => 2.5 ],
			] ) ],
			'size within range and allowed units' => [ $this->size_overrides() ],
			'size in degrees' => [ $this->size_overrides( [
				'value' => [ '$$type' => 'size', 'value' => [ 'size' => 90, 'unit' => 'deg' ] ],
				'default' => [ '$$type' => 'size', 'value' => [ 'size' => 0, 'unit' => 'deg' ] ],
				'units' => $this->string_array_prop( [ 'deg', '%', 'auto' ] ),
			] ) ],
			'size set to auto' => [ $this->size_overrides( [
				'value' => [ '$$type' => 'size', 'value' => [ 'size' => '', 'unit' => 'auto' ] ],
				'default' => [ '$$type' => 'size', 'value' => [ 'size' => 0, 'unit' => 'px' ] ],
				'units' => $this->string_array_prop( [ 'px', 'auto' ] ),
			] ) ],
			'label at the limit' => [ [ 'label' => $this->string_prop( str_repeat( 'a', self::LABEL_LENGTH_LIMIT ) ) ] ],
			'min equal to max' => [ [
				'min' => [ '$$type' => 'number', 'value' => 1.5 ],
				'max' => [ '$$type' => 'number', 'value' => 1.5 ],
				'value' => [ '$$type' => 'size', 'value' => [ 'size' => 1.5, 'unit' => 'px' ] ],
				'default' => [ '$$type' => 'size', 'value' => [ 'size' => 1.5, 'unit' => 'px' ] ],
			] ],
			'select with options at the limit' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'option1' ),
				'default' => $this->string_prop( 'option1' ),
				'options' => $this->string_array_prop( array_map( fn( $index ) => 'option' . $index, range( 1, self::SELECT_OPTIONS_LIMIT ) ) ),
			] ],
			'text' => [ [
				'control' => $this->string_prop( 'text' ),
				'value' => $this->string_prop( 'hello' ),
				'default' => $this->string_prop( 'hi' ),
			] ],
			'color' => [ [
				'control' => $this->string_prop( 'color' ),
				'value' => [ '$$type' => 'color', 'value' => '#ff0000' ],
				'default' => [ '$$type' => 'color', 'value' => '#00ff00' ],
			] ],
			'switch' => [ [
				'control' => $this->string_prop( 'switch' ),
				'value' => [ '$$type' => 'boolean', 'value' => false ],
				'default' => [ '$$type' => 'boolean', 'value' => true ],
			] ],
			'select with a value in options' => [ [
				'control' => $this->string_prop( 'select' ),
				'value' => $this->string_prop( 'b' ),
				'default' => $this->string_prop( 'a' ),
				'options' => $this->string_array_prop( [ 'a', 'b' ] ),
			] ],
		];
	}

	public function test_validate__rejects_more_params_than_the_limit() {
		// Arrange.
		$params = $this->params_prop( $this->params_with_unique_keys( self::PARAMS_LIMIT + 1 ) );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__accepts_params_at_the_limit() {
		// Arrange.
		$params = $this->params_prop( $this->params_with_unique_keys( self::PARAMS_LIMIT ) );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_validate__rejects_duplicate_param_keys() {
		// Arrange.
		$params = $this->params_prop( [ $this->create_code_effect_param(), $this->create_code_effect_param() ] );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_validate__accepts_an_option_without_fx_version() {
		// Arrange.
		$option = $this->create_code_effect_option();
		unset( $option['value']['fx_version'] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertTrue( $result );
	}

	/**
	 * @dataProvider invalid_fx_versions
	 */
	public function test_validate__rejects_an_invalid_fx_version( $fx_version ) {
		// Arrange.
		$option = $this->create_code_effect_option( [ 'fx_version' => [ '$$type' => 'number', 'value' => $fx_version ] ] );

		// Act.
		$result = Code_Effect_Option_Prop_Type::make()->validate( $option );

		// Assert.
		$this->assertFalse( $result );
	}

	public function invalid_fx_versions(): array {
		return [
			'zero' => [ 0 ],
			'negative' => [ -1 ],
			'fraction' => [ 1.5 ],
		];
	}

	public function test_validate__ignores_numeric_constraints_on_a_non_numeric_control() {
		// Arrange.
		$params = $this->params_prop( [ $this->create_code_effect_param( [
			'control' => $this->string_prop( 'text' ),
			'value' => $this->string_prop( 'a' ),
			'default' => $this->string_prop( 'a' ),
			'min' => [ '$$type' => 'number', 'value' => 3 ],
			'max' => [ '$$type' => 'number', 'value' => 2 ],
			'step' => [ '$$type' => 'number', 'value' => 0 ],
		] ) ] );

		// Act.
		$result = Code_Effect_Params_Prop_Type::make()->validate( $params );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_sanitize__keeps_fx_version_and_the_code_string_unchanged() {
		// Arrange.
		$code = '({ element }) => { if ( 1 < 2 && "<b>" ) { element.title = \'a\\\\b\'; } }';
		$option = $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] );
		$effect = $this->create_code_effect( [ $option ], 0 );

		// Act.
		$sanitized = Code_Effect_Prop_Type::make()->sanitize( $effect );

		// Assert.
		$option_value = $sanitized['value']['options']['value'][0]['value'];
		$this->assertSame( $code, $option_value['code']['value'] );
		$this->assertSame( 1, $option_value['fx_version']['value'] );
	}

	public function test_validate__keeps_an_animation_without_a_code_effect_valid() {
		// Arrange.
		$animation = [
			'$$type' => 'animation-preset-props',
			'value' => [
				'effect' => $this->string_prop( 'fade' ),
				'type' => $this->string_prop( 'in' ),
				'direction' => $this->string_prop( '' ),
			],
		];

		// Act.
		$result = Animation_Preset_Prop_Type::make()->validate( $animation );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_to_json_schema__exposes_the_options_limits() {
		// Act.
		$schema = Code_Effect_Options_Prop_Type::make()->to_json_schema();

		// Assert.
		$this->assertSame( Code_Effect_Options_Prop_Type::MIN_OPTIONS, $schema['properties']['value']['minItems'] );
		$this->assertSame( Code_Effect_Options_Prop_Type::MAX_OPTIONS, $schema['properties']['value']['maxItems'] );
	}

	public function test_to_json_schema__describes_the_selected_range() {
		// Act.
		$schema = Code_Effect_Prop_Type::make()->to_json_schema();

		// Assert.
		$description = $schema['properties']['value']['properties']['selected']['description'];
		$this->assertStringContainsString( '0 to the number of options minus 1', $description );
	}

	public function test_to_json_schema__states_that_code_effects_ignore_type_and_direction() {
		// Act.
		$schema = Animation_Preset_Prop_Type::make()->to_json_schema();

		// Assert.
		$description = $schema['properties']['value']['properties']['code_effect']['description'];
		$this->assertStringContainsString( 'type and direction of a code effect are ignored', $description );
	}
}
