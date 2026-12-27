<?php

namespace Elementor\Testing\Modules\AtomicWidgets\ImportExport;

use Elementor\Modules\AtomicWidgets\ImportExport\Modifiers\Interactions_Props_Modifier;
use Elementor\Modules\AtomicWidgets\ImportExport\Modifiers\Styles_Props_Modifier;
use Elementor\Modules\AtomicWidgets\PropsResolver\Import_Export_Props_Resolver;
use Elementor\Modules\AtomicWidgets\Styles\Style_Schema;
use Elementor\Modules\Interactions\Schema\Interactions_Schema;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../interactions/utils.php';

class Test_Interactions_Props_Modifier extends Elementor_Test_Base {
	use \Interactions_Utils;

	const DURATION = 300;
	const DELAY = 50;

	private function number( int $value ): array {
		return [ '$$type' => 'number', 'value' => $value ];
	}

	private function modify( array $element ): array {
		$schema = Interactions_Schema::get()['items'][0]->get_shape();

		return Interactions_Props_Modifier::make( Import_Export_Props_Resolver::for_import(), $schema )->run( $element );
	}

	public function test_run__converts_number_timing_to_milliseconds() {
		// Arrange
		$animation = $this->create_animation();
		$animation['value']['timing_config'] = [
			'$$type' => 'timing-config',
			'value' => [ 'duration' => $this->number( self::DURATION ), 'delay' => $this->number( self::DELAY ) ],
		];
		$item = $this->create_interaction_item( 'temp-1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );
		$element = [ 'id' => 'abc1234', 'elType' => 'e-flexbox', 'interactions' => $this->create_interactions_list_array( [ $item ] ) ];

		// Act
		$result = $this->modify( $element );

		// Assert
		$timing = $result['interactions']['items'][0]['value']['animation']['value']['timing_config']['value'];
		$this->assertEquals( [ 'size' => self::DURATION, 'unit' => 'ms' ], $timing['duration']['value'] );
		$this->assertEquals( [ 'size' => self::DELAY, 'unit' => 'ms' ], $timing['delay']['value'] );
	}

	public function test_styles_modifier__ignores_an_element_without_styles() {
		// Arrange
		$modifier = Styles_Props_Modifier::make( Import_Export_Props_Resolver::for_import(), Style_Schema::get() );
		$element = [ 'id' => 'abc1234', 'elType' => 'e-flexbox' ];

		// Act
		$result = $modifier->run( $element );

		// Assert
		$this->assertSame( $element, $result );
	}
}
