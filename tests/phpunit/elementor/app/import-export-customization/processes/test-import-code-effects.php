<?php
namespace Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Processes;

use Elementor\App\Modules\ImportExportCustomization\Processes\Import;
use Elementor\App\Modules\ImportExportCustomization\Runners\Import\Import_Runner_Base;
use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../../modules/interactions/utils.php';

class Code_Effect_Page_Runner extends Import_Runner_Base {
	public static $elements = [];
	public static $page_id = 0;
	public static $was_authoring_during_import = null;

	public static function get_name(): string {
		return 'code-effect-page';
	}

	public function should_import( array $data ) {
		return true;
	}

	public function import( array $data, array $imported_data ) {
		$document = Plugin::$instance->documents->create( 'wp-page', [ 'post_title' => 'Imported', 'post_status' => 'publish' ] );
		$document->save( [ 'elements' => self::$elements ] );

		self::$page_id = $document->get_main_id();
		self::$was_authoring_during_import = Code_Effect_Authoring::is_active();

		return [];
	}
}

/**
 * @group Elementor
 * @group Elementor/ImportExportCustomization
 * @group Elementor/ImportExportCustomization/Processes
 *
 * @group kit-import-export-customization
 */
class Test_Import_Code_Effects extends Elementor_Test_Base {
	use \Interactions_Utils;

	const MOCK_KIT_ZIP_PATH = __DIR__ . '/../mock/sample-kit.zip';
	const EFFECT_CODE = '({ element, params, fx }) => { fx.animate( element, { content: "a\\\\b\"c" } ); }';
	const CODE_EFFECT_ITEM_ID = 'code-item';
	const PRESET_ITEM_ID = 'preset-item';

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

		Code_Effect_Page_Runner::$elements = [ $this->make_element() ];
		Code_Effect_Page_Runner::$page_id = 0;
		Code_Effect_Page_Runner::$was_authoring_during_import = null;
	}

	public function tearDown(): void {
		remove_all_filters( 'user_has_cap' );

		parent::tearDown();
	}

	public function test_run__keeps_code_effect_for_user_with_unfiltered_html() {
		// Arrange
		$import = $this->make_import();

		// Act
		$import->run();

		// Assert
		$this->assert_code_effect_kept( $this->get_saved_items() );
		$this->assertFalse( Code_Effect_Authoring::is_active() );
	}

	public function test_run_runner__keeps_code_effect_for_user_with_unfiltered_html() {
		// Arrange
		$import = $this->make_import();

		// Act
		$import->run_runner( Code_Effect_Page_Runner::get_name() );

		// Assert
		$this->assert_code_effect_kept( $this->get_saved_items() );
	}

	public function test_run__drops_code_effect_but_keeps_preset_without_unfiltered_html() {
		// Arrange
		$this->revoke_unfiltered_html();
		$import = $this->make_import();

		// Act
		$import->run();

		// Assert
		$this->assert_code_effect_dropped( $this->get_saved_items() );
	}

	public function test_run_runner__drops_code_effect_but_keeps_preset_without_unfiltered_html() {
		// Arrange
		$this->revoke_unfiltered_html();
		$import = $this->make_import();

		// Act
		$import->run_runner( Code_Effect_Page_Runner::get_name() );

		// Assert
		$this->assert_code_effect_dropped( $this->get_saved_items() );
	}

	public function test_run__does_not_author_while_runners_run() {
		// Arrange
		$import = $this->make_import();

		// Act
		$import->run();

		// Assert
		$this->assertFalse( Code_Effect_Page_Runner::$was_authoring_during_import );
	}

	private function make_import(): Import {
		$import = new Import( static::MOCK_KIT_ZIP_PATH );
		$import->register( new Code_Effect_Page_Runner() );

		return $import;
	}

	private function make_element(): array {
		$code_effect_item = $this->create_interaction_item( self::CODE_EFFECT_ITEM_ID, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => [
				'$$type' => 'animation-preset-props',
				'value' => [
					'effect' => [ '$$type' => 'string', 'value' => 'code' ],
					'type' => [ '$$type' => 'string', 'value' => 'in' ],
					'direction' => [ '$$type' => 'string', 'value' => '' ],
					'timing_config' => [ '$$type' => 'timing-config', 'value' => [ 'duration' => [ '$$type' => 'number', 'value' => 600 ], 'delay' => [ '$$type' => 'number', 'value' => 0 ] ] ],
					'code_effect' => $this->create_code_effect( [ $this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => self::EFFECT_CODE ] ] ) ], 0 ),
				],
			],
		] );

		$preset_item = $this->create_interaction_item( self::PRESET_ITEM_ID, [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $this->create_animation(),
		] );

		return [
			'id' => 'imported-el',
			'elType' => 'e-flexbox',
			'settings' => [],
			'elements' => [],
			'interactions' => $this->create_interactions_list( [ $code_effect_item, $preset_item ] ),
		];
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

	private function get_saved_items(): array {
		$elements = Plugin::$instance->documents->get( Code_Effect_Page_Runner::$page_id )->get_json_meta( '_elementor_data' );
		$elements = Code_Effect_Code_Refs::inline_in_elements( $elements );
		$interactions = $elements[0]['interactions'] ?? [];
		$decoded = is_string( $interactions ) ? json_decode( $interactions, true ) : $interactions;

		$items = [];

		foreach ( $decoded['items'] ?? [] as $item ) {
			$items[ $item['value']['interaction_id']['value'] ] = $item;
		}

		return $items;
	}

	private function assert_code_effect_kept( array $items ): void {
		$this->assertArrayHasKey( self::PRESET_ITEM_ID, $items );
		$this->assertArrayHasKey( self::CODE_EFFECT_ITEM_ID, $items );

		$code_effect = $items[ self::CODE_EFFECT_ITEM_ID ]['value']['animation']['value']['code_effect']['value'];

		$this->assertSame( self::EFFECT_CODE, $code_effect['options']['value'][0]['value']['code']['value'] );
		$this->assertSame( 0, $code_effect['selected']['value'] );
	}

	private function assert_code_effect_dropped( array $items ): void {
		$this->assertArrayHasKey( self::PRESET_ITEM_ID, $items );
		$this->assertArrayNotHasKey( self::CODE_EFFECT_ITEM_ID, $items );
	}
}
