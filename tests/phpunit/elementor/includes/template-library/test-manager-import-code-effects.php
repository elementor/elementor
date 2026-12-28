<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Modules\Interactions\Code_Effect_Removals;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../modules/interactions/utils.php';

class Elementor_Test_Manager_Import_Code_Effects extends Elementor_Test_Base {
	use \Interactions_Utils;

	const DURATION_MS = 600;
	const TEMPLATE_VERSION = '0.4';
	const EFFECT_CODE = '({ element }) => { element.dataset.imported = "1"; }';
	const UNKNOWN_HASH = '0000000000000000000000000000000000000000000000000000000000000001';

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

	private function template_json( array $code, string $title = 'With code' ): string {
		$animation = $this->create_animation();
		$animation['value']['effect']['value'] = 'code';
		$animation['value']['timing_config'] = [
			'$$type' => 'timing-config',
			'value' => [ 'duration' => $this->size( self::DURATION_MS ), 'delay' => $this->size( 0 ) ],
		];
		$animation['value']['code_effect'] = $this->create_code_effect( [
			$this->create_code_effect_option( [ 'code' => $code ] ),
		], 0 );

		$item = $this->create_interaction_item( 'temp-code', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		return wp_json_encode( [
			'version' => self::TEMPLATE_VERSION,
			'title' => $title,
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
		] );
	}

	private function inline_code(): array {
		return [ '$$type' => 'code', 'value' => self::EFFECT_CODE ];
	}

	private function import( ?array $code = null ): array {
		return $this->manager->import_template( [
			'source' => 'local',
			'fileName' => 'with-code.json',
			'fileData' => base64_encode( $this->template_json( $code ?? $this->inline_code() ) ),
		] );
	}

	private function import_zip( array $templates_json_by_name ): array {
		add_filter( 'elementor/files/allow_unfiltered_upload', '__return_true' );

		$path = wp_tempnam( 'templates.zip' );
		$zip = new \ZipArchive();
		$zip->open( $path, \ZipArchive::OVERWRITE );

		foreach ( $templates_json_by_name as $name => $json ) {
			$zip->addFromString( $name, $json );
		}

		$zip->close();
		$data = base64_encode( file_get_contents( $path ) );
		unlink( $path );

		return $this->manager->import_template( [ 'source' => 'local', 'fileName' => 'templates.zip', 'fileData' => $data ] );
	}

	private function stored_ref(): array {
		return [ '$$type' => 'code-ref', 'value' => Code_Effect_Source_Store::put( self::EFFECT_CODE ) ];
	}

	private function saved_data( array $template ): string {
		return (string) get_post_meta( $template['template_id'], '_elementor_data', true );
	}

	public function test_import_template__reports_removed_code_effects_for_a_user_who_cannot_author() {
		// Arrange
		$this->revoke_unfiltered_html();

		// Act
		$result = $this->import();

		// Assert
		$this->assertCount( 1, $result );
		$this->assertSame( 1, $result[0][ Code_Effect_Removals::RESPONSE_KEY ] );
	}

	public function test_import_template__reports_nothing_removed_for_a_user_who_can_author() {
		// Act
		$result = $this->import();

		// Assert
		$this->assertCount( 1, $result );
		$this->assertSame( 0, $result[0][ Code_Effect_Removals::RESPONSE_KEY ] );
	}

	public function test_import_template__removes_and_reports_a_code_hash_the_site_does_not_know() {
		// Act
		$result = $this->import( [ '$$type' => 'code-ref', 'value' => self::UNKNOWN_HASH ] );

		// Assert
		$this->assertCount( 1, $result );
		$this->assertSame( 1, $result[0][ Code_Effect_Removals::RESPONSE_KEY ] );
		$this->assertStringNotContainsString( 'code-effect-option', $this->saved_data( $result[0] ) );
	}

	public function test_import_template__keeps_a_code_hash_the_site_knows() {
		// Arrange
		$ref = $this->stored_ref();

		// Act
		$result = $this->import( $ref );

		// Assert
		$this->assertSame( 0, $result[0][ Code_Effect_Removals::RESPONSE_KEY ] );
		$this->assertStringContainsString( 'code-effect-option', $this->saved_data( $result[0] ) );
	}

	public function test_import_template__removes_a_known_code_hash_for_a_user_who_cannot_author() {
		// Arrange
		$ref = $this->stored_ref();
		$this->revoke_unfiltered_html();

		// Act
		$result = $this->import( $ref );

		// Assert
		$this->assertSame( 1, $result[0][ Code_Effect_Removals::RESPONSE_KEY ] );
		$this->assertStringNotContainsString( 'code-effect-option', $this->saved_data( $result[0] ) );
	}

	public function test_import_template__counts_removed_code_effects_per_template_in_a_zip() {
		// Act
		$result = $this->import_zip( [
			'unknown.json' => $this->template_json( [ '$$type' => 'code-ref', 'value' => self::UNKNOWN_HASH ], 'Unknown' ),
			'inline.json' => $this->template_json( $this->inline_code(), 'Inline' ),
		] );

		// Assert
		$counts = array_column( $result, Code_Effect_Removals::RESPONSE_KEY, 'title' );
		$this->assertSame( 1, $counts['Unknown'] );
		$this->assertSame( 0, $counts['Inline'] );
	}
}
