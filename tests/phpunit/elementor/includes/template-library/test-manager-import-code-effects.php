<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Modules\Interactions\Code_Effect_Removals;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../modules/interactions/utils.php';

class Elementor_Test_Manager_Import_Code_Effects extends Elementor_Test_Base {
	use \Interactions_Utils;

	const DURATION_MS = 600;
	const TEMPLATE_VERSION = '0.4';

	private $manager;

	public function setUp(): void {
		parent::setUp();
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

		$this->manager = Plugin::$instance->templates_manager;
		Code_Effect_Removals::reset();
	}

	private function revoke_unfiltered_html(): void {
		add_filter( 'user_has_cap', function ( $caps ) {
			$caps['unfiltered_html'] = false;

			return $caps;
		} );

		if ( is_multisite() ) {
			revoke_super_admin( get_current_user_id() );
		}
	}

	private function size( int $value ): array {
		return [ '$$type' => 'size', 'value' => [ 'size' => $value, 'unit' => 'ms' ] ];
	}

	private function template_file_data(): string {
		$animation = $this->create_animation();
		$animation['value']['effect']['value'] = 'code';
		$animation['value']['timing_config'] = [
			'$$type' => 'timing-config',
			'value' => [ 'duration' => $this->size( self::DURATION_MS ), 'delay' => $this->size( 0 ) ],
		];
		$animation['value']['code_effect'] = $this->create_code_effect( [
			$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => '({ element }) => { element.dataset.imported = "1"; }' ] ] ),
		], 0 );

		$item = $this->create_interaction_item( 'temp-code', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		return base64_encode( wp_json_encode( [
			'version' => self::TEMPLATE_VERSION,
			'title' => 'With code',
			'type' => 'page',
			'page_settings' => [],
			'content' => [ [
				'id' => 'abc1234',
				'elType' => 'e-flexbox',
				'settings' => [],
				'styles' => [],
				'elements' => [],
				'interactions' => $this->create_interactions_list( [ $item ] ),
			] ],
		] ) );
	}

	private function import(): array {
		return $this->manager->import_template( [
			'source' => 'local',
			'fileName' => 'with-code.json',
			'fileData' => $this->template_file_data(),
		] );
	}

	public function test_import_template__reports_removed_code_effects_for_a_user_who_cannot_author() {
		// Arrange
		$this->revoke_unfiltered_html();

		// Act
		$result = $this->import();

		// Assert
		$this->assertCount( 1, $result['templates'] );
		$this->assertSame( 1, $result[ Code_Effect_Removals::RESPONSE_KEY ] );
	}

	public function test_import_template__reports_nothing_removed_for_a_user_who_can_author() {
		// Act
		$result = $this->import();

		// Assert
		$this->assertCount( 1, $result['templates'] );
		$this->assertSame( 0, $result[ Code_Effect_Removals::RESPONSE_KEY ] );
	}
}
