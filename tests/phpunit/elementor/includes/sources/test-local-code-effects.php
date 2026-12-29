<?php
namespace Elementor\Testing\Includes;

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\TemplateLibrary\Source_Local;
use ElementorEditorTesting\Elementor_Test_Base;
use Interactions_Utils;

require_once __DIR__ . '/../../modules/interactions/utils.php';

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Local_Code_Effects extends Elementor_Test_Base {
	use Interactions_Utils;

	const CODE = '({ element }) => { element.hidden = true; }';

	private Source_Local $source;

	private string $zip_path;

	public function setUp(): void {
		parent::setUp();

		$this->act_as_admin();

		$this->source = new class() extends Source_Local {
			public string $served_zip = '';

			protected function send_file_headers( $file_name, $file_size ) {}

			protected function serve_zip( $zip_complete_path ): void {
				$this->served_zip = file_get_contents( $zip_complete_path );
			}

			protected function halt_export(): void {
				throw new \Exception( 'export halted' );
			}
		};

		$this->zip_path = trailingslashit( get_temp_dir() ) . 'local-code-effects-' . wp_generate_password( 8, false ) . '.zip';
	}

	public function tearDown(): void {
		wp_delete_file( $this->zip_path );

		parent::tearDown();
	}

	private function create_template_with_code(): int {
		$time_size = fn( $size ) => [
			'$$type' => 'size',
			'value' => [
				'size' => $size,
				'unit' => 'ms',
			],
		];

		$animation = $this->create_animation( [ 'effect' => 'code' ] );
		$animation['value']['timing_config']['value'] = [
			'duration' => $time_size( 600 ),
			'delay' => $time_size( 0 ),
		];
		$animation['value']['code_effect'] = $this->create_code_effect( [
			$this->create_code_effect_option( [
				'code' => [
					'$$type' => 'code',
					'value' => self::CODE,
				],
			] ),
		] );

		$item = $this->create_interaction_item( 'code-item', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		$element = [
			'id' => 'aaaa1111',
			'elType' => 'e-flexbox',
			'settings' => [],
			'styles' => [],
			'interactions' => wp_json_encode( $this->create_interactions_list_array( [ $item ] ) ),
			'elements' => [],
		];

		return Code_Effect_Authoring::run( fn() => $this->source->save_item( [
			'title' => 'Template with code',
			'type' => 'page',
			'content' => [ $element ],
		] ) );
	}

	private function export_to_zip( int $template_id ): \ZipArchive {
		try {
			$this->source->export_template( $template_id );
		} catch ( \Exception $e ) {
			unset( $e );
		}

		file_put_contents( $this->zip_path, $this->source->served_zip );

		$zip = new \ZipArchive();
		$zip->open( $this->zip_path );

		return $zip;
	}

	private function delete_stored_code(): void {
		$hash = Code_Effect_Source_Store::hash_for( self::CODE );

		foreach ( get_posts( [
			'post_type' => Code_Effect_Source_Store::POST_TYPE,
			'name' => $hash,
			'post_status' => 'any',
			'fields' => 'ids',
		] ) as $post_id ) {
			wp_delete_post( $post_id, true );
		}
	}

	private function import_zip( ?string $decision ) {
		$copy = $this->zip_path . '.copy.zip';
		copy( $this->zip_path, $copy );

		return $this->source->import_template( 'templates.zip', $copy, 'match_site', $decision );
	}

	private function get_imported_data( array $items ): string {
		return get_post_meta( $items[0]['template_id'], '_elementor_data', true );
	}

	public function test_export_template__zips_code_into_shared_directory_without_inlining_it() {
		// Arrange.
		$template_id = $this->create_template_with_code();
		$hash = Code_Effect_Source_Store::hash_for( self::CODE );

		// Act.
		$zip = $this->export_to_zip( $template_id );

		// Assert.
		$json_names = array_values( array_filter( $this->get_zip_names( $zip ), fn( $name ) => str_ends_with( $name, '.json' ) ) );

		$this->assertSame( self::CODE, $zip->getFromName( "code-effects/{$hash}.js" ) );
		$this->assertCount( 1, $json_names );
		$this->assertStringNotContainsString( self::CODE, $zip->getFromName( $json_names[0] ) );
		$this->assertStringContainsString( $hash, $zip->getFromName( $json_names[0] ) );
	}

	private function get_zip_names( \ZipArchive $zip ): array {
		return array_map( fn( $index ) => $zip->getNameIndex( $index ), range( 0, $zip->numFiles - 1 ) );
	}

	public function test_get_import_options__reports_code_effects() {
		// Arrange.
		$this->export_to_zip( $this->create_template_with_code() );

		// Act.
		$options = $this->source->get_import_options( 'templates.zip', $this->zip_path );

		// Assert.
		$this->assertTrue( $options['has_code_effects'] );
		$this->assertTrue( $options['can_author_code_effects'] );
		$this->assertFalse( $options['has_global_styles'] );
	}

	public function test_import_template__keeps_code_only_with_import_decision() {
		// Arrange.
		$this->export_to_zip( $this->create_template_with_code() );
		$this->delete_stored_code();

		// Act.
		$without_decision = $this->import_zip( null );
		$skipped = $this->import_zip( 'skip' );

		// Assert.
		$this->assertStringNotContainsString( 'code-ref', $this->get_imported_data( $without_decision ) );
		$this->assertStringNotContainsString( 'code-ref', $this->get_imported_data( $skipped ) );
		$this->assertFalse( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::CODE ) ) );

		// Act.
		$imported = $this->import_zip( 'import' );

		// Assert.
		$this->assertStringContainsString( 'code-ref', $this->get_imported_data( $imported ) );
		$this->assertTrue( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::CODE ) ) );
	}

	public function test_import_template__drops_code_when_user_cannot_author() {
		// Arrange.
		$this->export_to_zip( $this->create_template_with_code() );
		$this->delete_stored_code();
		add_filter( 'user_has_cap', function ( $capabilities ) {
			$capabilities['unfiltered_html'] = false;

			return $capabilities;
		}, 99 );

		// Act.
		$items = $this->import_zip( 'import' );

		// Assert.
		$this->assertStringNotContainsString( 'code-ref', $this->get_imported_data( $items ) );
		$this->assertFalse( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::CODE ) ) );
	}
}
