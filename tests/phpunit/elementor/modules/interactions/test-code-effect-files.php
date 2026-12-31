<?php

use Elementor\Modules\Interactions\Code_Effect_Files;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Props\Code_Ref_Prop_Type;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Code_Effect_Files extends Elementor_Test_Base {
	const CODE = '({ element }) => { element.hidden = true; }';

	private string $directory;

	public function setUp(): void {
		parent::setUp();

		$this->directory = trailingslashit( get_temp_dir() ) . 'code-effect-files-' . wp_generate_password( 8, false );
		wp_mkdir_p( $this->directory . '/' . Code_Effect_Files::DIRECTORY );
	}

	public function tearDown(): void {
		array_map( 'unlink', glob( $this->directory . '/' . Code_Effect_Files::DIRECTORY . '/*' ) );
		rmdir( $this->directory . '/' . Code_Effect_Files::DIRECTORY );
		rmdir( $this->directory );

		parent::tearDown();
	}

	private function write_file( string $name, string $content ): void {
		file_put_contents( $this->directory . '/' . Code_Effect_Files::DIRECTORY . '/' . $name, $content );
	}

	public function test_collect_hashes__finds_refs_in_arrays_and_json_strings_once() {
		// Arrange.
		$hash = Code_Effect_Source_Store::hash_for( self::CODE );
		$ref = Code_Ref_Prop_Type::make_ref( $hash );
		$data = [
			[ 'interactions' => [ 'code' => $ref ] ],
			[ 'interactions' => wp_json_encode( [ 'items' => [ [ 'code' => $ref ] ] ] ) ],
		];

		// Act.
		$result = Code_Effect_Files::collect_hashes( $data );

		// Assert.
		$this->assertSame( [ $hash ], $result );
	}

	public function test_collect_hashes__ignores_data_without_refs() {
		// Act & Assert.
		$this->assertSame( [], Code_Effect_Files::collect_hashes( [ 'title' => 'code-ref' ] ) );
	}

	public function test_build_export_files__returns_stored_code_by_path_and_skips_unknown_hashes() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		$unknown = Code_Effect_Source_Store::hash_for( 'unknown()' );

		// Act.
		$result = Code_Effect_Files::build_export_files( [ $hash, $unknown ] );

		// Assert.
		$this->assertSame( [ Code_Effect_Files::get_relative_path( $hash ) => self::CODE ], $result );
	}

	public function test_import_from_directory__stores_code_whose_content_matches_its_name() {
		// Arrange.
		$hash = Code_Effect_Source_Store::hash_for( self::CODE );
		$this->write_file( $hash . '.js', self::CODE );

		// Act.
		$result = Code_Effect_Files::import_from_directory( $this->directory );

		// Assert.
		$this->assertSame( [ $hash ], $result['created'] );
		$this->assertSame( self::CODE, Code_Effect_Source_Store::get( $hash ) );
	}

	public function test_import_from_directory__rejects_content_that_does_not_match_its_name() {
		// Arrange.
		$hash = Code_Effect_Source_Store::hash_for( self::CODE );
		$this->write_file( $hash . '.js', 'tampered()' );

		// Act.
		$result = Code_Effect_Files::import_from_directory( $this->directory );

		// Assert.
		$this->assertSame( [ $hash ], $result['failed'] );
		$this->assertFalse( Code_Effect_Source_Store::has( $hash ) );
	}

	public function test_import_from_directory__skips_code_the_site_already_has() {
		// Arrange.
		$hash = Code_Effect_Source_Store::put( self::CODE );
		$this->write_file( $hash . '.js', self::CODE );

		// Act.
		$result = Code_Effect_Files::import_from_directory( $this->directory );

		// Assert.
		$this->assertSame( [ $hash ], $result['skipped'] );
	}

	public function test_import_from_directory__ignores_files_with_invalid_names() {
		// Arrange.
		$this->write_file( 'hello.js', self::CODE );

		// Act.
		$result = Code_Effect_Files::import_from_directory( $this->directory );

		// Assert.
		$this->assertSame( [ 'created' => [], 'skipped' => [], 'failed' => [] ], $result );
		$this->assertFalse( Code_Effect_Files::directory_has_files( $this->directory ) );
	}

	public function test_is_import_confirmed__requires_consent_and_permission() {
		// Arrange.
		$customization = [ Code_Effect_Files::CUSTOMIZATION_KEY => [ Code_Effect_Files::CUSTOMIZATION_IMPORT => true ] ];

		// Act & Assert.
		$this->act_as_admin();
		$this->assertTrue( Code_Effect_Files::is_import_confirmed( $customization ) );
		$this->assertFalse( Code_Effect_Files::is_import_confirmed( [] ) );
		$this->assertFalse( Code_Effect_Files::is_import_confirmed( null ) );

		wp_set_current_user( self::factory()->user->create( [ 'role' => 'author' ] ) );
		$this->assertFalse( Code_Effect_Files::is_import_confirmed( $customization ) );
	}
}
