<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Semantics;

use Elementor\Core\Utils\Api\Parse_Errors;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Semantics_Rules;
use Elementor\Modules\CompositeWidgets\Semantics\Price_Parser;
use Elementor\Modules\CompositeWidgets\Semantics\Prop_Value_Reader;
use Elementor\Modules\CompositeWidgets\Semantics\Semantic_Record_Extractor;
use Elementor\Modules\CompositeWidgets\Semantics\Semantic_Records;
use Elementor\Modules\CompositeWidgets\Semantics\Semantics;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * DB-less: runs with tests/phpunit/run-unit.sh as well as the full suite.
 */
class Test_Semantics extends TestCase {
	const PRICING_CARD_FILE = __DIR__ . '/../../../../../../modules/composite-widgets/schema/examples/pricing-card.json';

	public function test_extract__reads_the_pricing_card_template_as_an_offer() {
		// Arrange.
		$definition = $this->pricing_card();

		// Act.
		$record = Semantic_Record_Extractor::extract( $definition['template'], Semantics::compile( $definition ) );

		// Assert.
		$this->assertSame( [
			'@type' => 'Offer',
			'name' => 'Pro',
			'price' => '29',
			'priceCurrency' => 'USD',
			'description' => [ 'Unlimited sites', 'Priority support' ],
		], $record );
	}

	public function test_extract__skips_removed_parts_and_unreadable_values() {
		// Arrange.
		$definition = $this->pricing_card();
		$instance = $definition['template'];
		unset( $instance['elements'][1] ); // The title part, removed by the user.
		$instance['elements'][2]['settings']['paragraph'] = [ '$$type' => 'dynamic', 'value' => [ 'name' => 'price' ] ];

		// Act.
		$record = Semantic_Record_Extractor::extract( $instance, Semantics::compile( $definition ) );

		// Assert.
		$this->assertSame( [
			'@type' => 'Offer',
			'description' => [ 'Unlimited sites', 'Priority support' ],
		], $record );
	}

	public function test_extract__reads_a_link_destination_url() {
		// Arrange.
		$definition = $this->pricing_card();
		$instance = $definition['template'];
		$instance['elements'][4]['settings']['link']['value']['destination']['value'] = 'https://example.com/buy';

		// Act.
		$record = Semantic_Record_Extractor::extract( $instance, Semantics::compile( $definition ) );

		// Assert.
		$this->assertSame( 'https://example.com/buy', $record['url'] );
	}

	public function test_collect__finds_widget_roots_anywhere_in_the_page_and_builds_one_graph() {
		// Arrange.
		$definition = $this->pricing_card();
		$card = array_merge( $definition['template'], [
			'id' => 'card1',
			'widget' => [
				'id' => 'elementor/pricing-card',
				'version' => 1,
			],
		] );
		$elements = [
			[
				'id' => 'section',
				'elType' => 'e-flexbox',
				'elements' => [ $card ],
			],
			[
				'id' => 'other',
				'elType' => 'e-flexbox',
				'widget' => [
					'id' => 'elementor/icon-button',
					'version' => 1,
				],
				'elements' => [],
			],
		];

		// Act.
		$records = Semantic_Records::collect( $elements, [ 'elementor/pricing-card' => Semantics::compile( $definition ) ] );
		$json_ld = Semantic_Records::to_json_ld( $records );

		// Assert.
		$this->assertCount( 1, $records );
		$this->assertSame( 'card1', $records[0]['element_id'] );
		$this->assertSame( 'https://schema.org', $json_ld['@context'] );
		$this->assertSame( 'Offer', $json_ld['@graph'][0]['@type'] );
		$this->assertNull( Semantic_Records::to_json_ld( [] ) );
	}

	/**
	 * @dataProvider price_texts
	 */
	public function test_price_parser( string $text, ?array $expected ) {
		$this->assertSame( $expected, Price_Parser::parse( $text ) );
	}

	public function price_texts(): array {
		return [
			'symbol first, period after' => [ '$29 / month', [ 'price' => '29', 'priceCurrency' => 'USD' ] ],
			'euro after, decimal comma' => [ '29,90 €', [ 'price' => '29.90', 'priceCurrency' => 'EUR' ] ],
			'iso code wins over symbol' => [ 'CAD $1,200', [ 'price' => '1200', 'priceCurrency' => 'CAD' ] ],
			'thousands and decimals' => [ '₪1.200,5', [ 'price' => '1200.50', 'priceCurrency' => 'ILS' ] ],
			'no currency' => [ '49', [ 'price' => '49' ] ],
			'no amount' => [ 'Free', null ],
		];
	}

	/**
	 * @dataProvider prop_values
	 */
	public function test_prop_value_reader( $value, ?string $expected ) {
		$this->assertSame( $expected, Prop_Value_Reader::read( $value ) );
	}

	public function prop_values(): array {
		return [
			'escaped html' => [ [ '$$type' => 'escaped-html', 'value' => 'Pro &amp; <b>more</b>' ], 'Pro & more' ],
			'html v3' => [ [ '$$type' => 'html-v3', 'value' => [ 'content' => [ '$$type' => 'string', 'value' => '<p>Hi  there</p>' ] ] ], 'Hi there' ],
			'image' => [ [ '$$type' => 'image', 'value' => [ 'src' => [ '$$type' => 'image-src', 'value' => [ 'url' => [ '$$type' => 'url', 'value' => 'https://x.test/a.png' ] ] ] ] ], 'https://x.test/a.png' ],
			'placeholder link' => [ [ '$$type' => 'link', 'value' => [ 'destination' => [ '$$type' => 'url', 'value' => '#' ] ] ], null ],
			'dynamic' => [ [ '$$type' => 'dynamic', 'value' => [] ], null ],
			'empty' => [ null, null ],
		];
	}

	public function test_rules__the_pricing_card_semantics_are_valid() {
		// Act.
		$errors = $this->validate( $this->pricing_card() );

		// Assert.
		$this->assertSame( '', $errors->to_string() );
	}

	/**
	 * @dataProvider invalid_semantics
	 */
	public function test_rules__reports_invalid_semantics( callable $change, string $path, string $code ) {
		// Arrange.
		$definition = $this->pricing_card();
		$change( $definition['semantics'] );

		// Act.
		$errors = $this->validate( $definition );

		// Assert.
		$this->assertSame( [ $path => $code ], array_column( $errors->all(), 'error', 'key' ) );
	}

	public function invalid_semantics(): array {
		return [
			'lowercase type' => [
				fn ( &$s ) => $s['type'] = 'offer',
				'semantics.type',
				Definition_Error_Codes::SEMANTICS_INVALID,
			],
			'unknown part' => [
				fn ( &$s ) => $s['properties']['name']['part'] = 'nope',
				'semantics.properties.name.part',
				Definition_Error_Codes::TARGET_PART_NOT_FOUND,
			],
			'unknown prop' => [
				fn ( &$s ) => $s['properties']['name']['prop'] = 'nope',
				'semantics.properties.name.prop',
				Definition_Error_Codes::TARGET_PROP_NOT_FOUND,
			],
			'repeated part without its repeater' => [
				fn ( &$s ) => $s['properties']['description'] = [ 'part' => 'feature_text', 'prop' => 'paragraph' ],
				'semantics.properties.description.part',
				Definition_Error_Codes::SEMANTICS_REPEATED_PART,
			],
			'part outside the repeater item' => [
				fn ( &$s ) => $s['properties']['description']['part'] = 'price',
				'semantics.properties.description.part',
				Definition_Error_Codes::REPEATER_FIELD_OUTSIDE_ITEM,
			],
			'unknown repeater' => [
				fn ( &$s ) => $s['properties']['description']['repeater'] = 'nope',
				'semantics.properties.description.repeater',
				Definition_Error_Codes::SEMANTICS_INVALID,
			],
			'unknown parser' => [
				fn ( &$s ) => $s['properties']['price']['parse'] = 'date',
				'semantics.properties.price.parse',
				Definition_Error_Codes::SEMANTICS_INVALID,
			],
			'no properties' => [
				fn ( &$s ) => $s['properties'] = [],
				'semantics.properties',
				Definition_Error_Codes::SEMANTICS_INVALID,
			],
		];
	}

	private function validate( array $definition ): Parse_Errors {
		$errors = Parse_Errors::make();

		( new Semantics_Rules() )->validate( $definition, $this->pricing_card_parts(), $errors );

		return $errors;
	}

	/**
	 * What `Template_Rules` indexes for the pricing card: each part with its element's props schema
	 * (only the prop names matter to these rules).
	 */
	private function pricing_card_parts(): array {
		$schema = fn ( array $props ) => [
			'path' => '',
			'schema' => array_fill_keys( $props, true ),
		];

		return [
			'root' => $schema( [] ),
			'badge' => $schema( [ 'paragraph' ] ),
			'title' => $schema( [ 'title' ] ),
			'price' => $schema( [ 'paragraph' ] ),
			'features' => $schema( [] ),
			'feature' => $schema( [] ),
			'feature_icon' => $schema( [ 'svg' ] ),
			'feature_text' => $schema( [ 'paragraph' ] ),
			'button' => $schema( [ 'text', 'link' ] ),
		];
	}

	private function pricing_card(): array {
		return json_decode( file_get_contents( self::PRICING_CARD_FILE ), true );
	}
}
