<?php

use Elementor\Modules\Interactions\Interactions_Collector;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use Elementor\Modules\Interactions\Module;
use Elementor\Modules\Interactions\Motion_Build;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 * @group Elementor\Modules\Interactions\Interactions_Frontend_Handler
 */
class Test_Interactions_Frontend_Handler_Code_Effects extends TestCase {
	use Interactions_Utils;

	const ELEMENT_ID = 'element-1';

	protected function tearDown(): void {
		Interactions_Collector::instance()->reset();
		Motion_Build::reset();
		remove_filter( 'script_loader_src', [ Motion_Build::class, 'filter_script_src' ] );
		wp_dequeue_script( Module::HANDLE_MOTION_JS );
		wp_dequeue_script( Module::HANDLE_FRONTEND );

		parent::tearDown();
	}

	private function option( string $name ): array {
		return $this->create_code_effect_option( [ 'name' => [ '$$type' => 'string', 'value' => $name ] ] );
	}

	private function code_item( array $options, int $selected ): array {
		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['code_effect'] = $this->create_code_effect( $options, $selected );

		return $this->create_interaction_item( 'code-1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );
	}

	private function option_names( array $item ): array {
		$options = $item['value']['animation']['value']['code_effect']['value']['options']['value'];

		return array_map( fn( $option ) => $option['value']['name']['value'], $options );
	}

	private function printed_output(): string {
		ob_start();
		( new Interactions_Frontend_Handler() )->print_interactions_data();

		return ob_get_clean();
	}

	private function printed_interactions(): array {
		$output = $this->printed_output();

		preg_match(
			'/<script[^>]*id="' . preg_quote( Module::SCRIPT_ID_INTERACTIONS_DATA, '/' ) . '"[^>]*>(.*?)<\/script>/s',
			$output,
			$matches
		);

		return json_decode( $matches[1], true );
	}

	public function test_print_interactions_data__prints_only_the_selected_option_and_keeps_collected_options() {
		// Arrange
		Interactions_Collector::instance()->register(
			self::ELEMENT_ID,
			[ $this->code_item( [ $this->option( 'A' ), $this->option( 'B' ), $this->option( 'C' ) ], 2 ) ]
		);

		// Act
		$printed = $this->printed_interactions();

		// Assert
		$this->assertSame( [ 'C' ], $this->option_names( $printed[0]['interactions'][0] ) );

		$collected = Interactions_Collector::instance()->get( self::ELEMENT_ID );
		$this->assertSame( [ 'A', 'B', 'C' ], $this->option_names( $collected[0] ) );
	}

	public function test_print_interactions_data__prints_config_json_script_tag() {
		Interactions_Collector::instance()->register(
			self::ELEMENT_ID,
			[ $this->code_item( [ $this->option( 'A' ) ], 0 ) ]
		);

		$output = $this->printed_output();

		$this->assertStringContainsString(
			'id="' . Module::SCRIPT_ID_INTERACTIONS_CONFIG . '"',
			$output
		);
		$this->assertStringContainsString( 'type="application/json"', $output );
	}

	public function test_print_interactions_data__applies_frontend_data_filter() {
		Interactions_Collector::instance()->register( self::ELEMENT_ID, [ $this->code_item( [ $this->option( 'A' ) ], 0 ) ] );

		add_filter( 'elementor/interactions/frontend_data', function( array $data ) {
			$data[0]['filtered'] = true;

			return $data;
		} );

		$printed = $this->printed_interactions();

		$this->assertTrue( $printed[0]['filtered'] );

		remove_all_filters( 'elementor/interactions/frontend_data' );
	}
}
