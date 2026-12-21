<?php

namespace Elementor\Testing\Modules\Interactions;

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
		parent::tearDown();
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
}
