<?php
namespace Elementor\Tests\Phpunit\Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Code_Effect_Kit_Scanner;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/utils.php';

class Test_Code_Effect_Kit_Scanner extends Elementor_Test_Base {
	use \Interactions_Utils;

	private string $directory;

	public function setUp(): void {
		parent::setUp();

		$this->directory = trailingslashit( get_temp_dir() ) . 'kit-scan-' . wp_generate_uuid4();
		wp_mkdir_p( $this->directory . '/content/page' );
	}

	public function tearDown(): void {
		\Elementor\Plugin::$instance->uploads_manager->remove_file_or_dir( $this->directory );

		parent::tearDown();
	}

	private function elements( string $effect ): array {
		$animation = $this->create_animation();
		$animation['value']['effect']['value'] = $effect;
		$item = $this->create_interaction_item( 'temp-1', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		return [ [
			'id' => 'abc1234',
			'elType' => 'e-flexbox',
			'elements' => [],
			'interactions' => $this->create_interactions_list( [ $item ] ),
		] ];
	}

	private function write_document( string $name, array $elements ): void {
		file_put_contents( "{$this->directory}/content/page/{$name}.json", wp_json_encode( [ 'content' => $elements ] ) );
	}

	public function test_directory_has_code_effects__true_for_a_document_with_a_code_effect() {
		// Arrange
		$this->write_document( '1', $this->elements( 'code' ) );

		// Act
		$result = Code_Effect_Kit_Scanner::directory_has_code_effects( $this->directory );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_directory_has_code_effects__false_for_other_effects() {
		// Arrange
		$this->write_document( '1', $this->elements( 'fade' ) );

		// Act
		$result = Code_Effect_Kit_Scanner::directory_has_code_effects( $this->directory );

		// Assert
		$this->assertFalse( $result );
	}

	public function test_directory_has_code_effects__finds_code_inside_post_meta_strings() {
		// Arrange
		$document = [ 'postmeta' => [ [ 'key' => '_elementor_data', 'value' => wp_json_encode( $this->elements( 'code' ) ) ] ] ];
		file_put_contents( "{$this->directory}/content/page/2.json", wp_json_encode( $document ) );

		// Act
		$result = Code_Effect_Kit_Scanner::directory_has_code_effects( $this->directory );

		// Assert
		$this->assertTrue( $result );
	}

	public function test_directory_has_code_effects__false_for_a_missing_directory() {
		// Act
		$result = Code_Effect_Kit_Scanner::directory_has_code_effects( $this->directory . '/missing' );

		// Assert
		$this->assertFalse( $result );
	}
}
