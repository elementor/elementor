<?php

namespace Elementor\Testing\Modules\Interactions;

use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Interactions\Interactions_Collector;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use Elementor\Modules\Interactions\Module;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Interactions_Frontend_Handler extends Elementor_Test_Base {
	const ELEMENT_ID = 'abc1234';
	const ANGLE_BRACKETS_TEXT = '</custom-tag><custom-tag>label</custom-tag>';

	public function setUp(): void {
		parent::setUp();
		Interactions_Collector::instance()->reset();
	}

	public function tearDown(): void {
		Interactions_Collector::instance()->reset();
		remove_all_filters( Interactions_Frontend_Handler::FRONTEND_DATA_FILTER );
		remove_all_filters( Interactions_Frontend_Handler::CONFIG_FILTER );
		parent::tearDown();
	}

	private function print_with_config( array $config ): string {
		Interactions_Collector::instance()->register( self::ELEMENT_ID, [ [ '$$type' => 'interaction-item', 'value' => [] ] ] );

		ob_start();
		( new Interactions_Frontend_Handler( fn() => $config ) )->print_interactions_data();

		return ob_get_clean();
	}

	private function printed_config( string $output ): array {
		$opening_tag = '<script type="application/json" id="' . Module::SCRIPT_ID_INTERACTIONS_CONFIG . '">';
		$start = strpos( $output, $opening_tag ) + strlen( $opening_tag );
		$json = substr( $output, $start, strpos( $output, '</script>', $start ) - $start );

		return json_decode( $json, true );
	}

	public function test_print_interactions_data__keeps_angle_brackets_inside_json_block() {
		// Arrange.
		$interactions = [
			[
				'$$type' => 'interaction-item',
				'value' => [
					'trigger' => [
						'$$type' => 'string',
						'value' => self::ANGLE_BRACKETS_TEXT,
					],
				],
				self::ANGLE_BRACKETS_TEXT => 1,
			],
		];
		Interactions_Collector::instance()->register( self::ELEMENT_ID, $interactions );
		$handler = new Interactions_Frontend_Handler();

		// Act.
		ob_start();
		$handler->print_interactions_data();
		$output = ob_get_clean();

		// Assert.
		$opening_tag = '<script type="application/json" id="' . Module::SCRIPT_ID_INTERACTIONS_DATA . '">';
		$closing_tag = '</script>';
		$this->assertStringStartsWith( $opening_tag, $output );
		$this->assertStringEndsWith( $closing_tag, $output );

		$json = substr( $output, strlen( $opening_tag ), - strlen( $closing_tag ) );
		$this->assertStringNotContainsString( '<', $json );
		$this->assertStringNotContainsString( '>', $json );
		$this->assertSame( $interactions, json_decode( $json, true )[0]['interactions'] );
	}

	public function test_print_interactions_data__prints_the_config_as_an_escaped_json_tag() {
		// Arrange.
		$config = [ 'constants' => [ 'label' => self::ANGLE_BRACKETS_TEXT ] ];

		// Act.
		$output = $this->print_with_config( $config );

		// Assert.
		$this->assertSame( $config, $this->printed_config( $output ) );
		$this->assertSame( 2, substr_count( $output, '</script>' ) );
		$this->assertStringNotContainsString( self::ANGLE_BRACKETS_TEXT, $output );
	}

	public function test_print_interactions_data__applies_the_config_filter() {
		// Arrange.
		add_filter( Interactions_Frontend_Handler::CONFIG_FILTER, fn( $config ) => $config + [ 'added' => true ] );

		// Act.
		$output = $this->print_with_config( [ 'constants' => [] ] );

		// Assert.
		$this->assertSame( [ 'constants' => [], 'added' => true ], $this->printed_config( $output ) );
	}

	public function test_print_interactions_data__applies_the_frontend_data_filter_before_printing() {
		// Arrange.
		add_filter( Interactions_Frontend_Handler::FRONTEND_DATA_FILTER, function ( $rows ) {
			$rows[0]['interactions'] = 'filtered';
			return $rows;
		} );
		Interactions_Collector::instance()->register( self::ELEMENT_ID, [ [ '$$type' => 'interaction-item', 'value' => [] ] ] );

		// Act.
		ob_start();
		( new Interactions_Frontend_Handler() )->print_interactions_data();
		$output = ob_get_clean();

		// Assert.
		$this->assertStringContainsString( '"interactions":"filtered"', $output );
	}

	public function test_collect_document_interactions__drops_code_effects_of_untrusted_posts_before_the_frontend_data_filter() {
		// Arrange.
		$post_id = self::factory()->post->create();
		$author_id = self::factory()->user->create( [ 'role' => 'author' ] );
		update_post_meta( $post_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $author_id );
		$code_item = [ 'value' => [ 'animation' => [ 'value' => [ 'effect' => [ 'value' => 'code' ] ] ] ] ];
		update_post_meta( $post_id, Interactions_Postmeta::META_KEY, [ self::ELEMENT_ID => [ $code_item ] ] );
		$received = null;
		add_filter( Interactions_Frontend_Handler::FRONTEND_DATA_FILTER, function ( $rows ) use ( &$received ) {
			$received = $rows;
			return $rows;
		} );
		$handler = new Interactions_Frontend_Handler();

		// Act.
		$handler->collect_document_interactions( [ [ 'id' => self::ELEMENT_ID ] ], $post_id );
		ob_start();
		$handler->print_interactions_data();
		ob_end_clean();

		// Assert.
		$this->assertSame( [], $received );
	}
}
