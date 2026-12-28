<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Interactions_Decoder;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../modules/interactions/utils.php';

class Elementor_Test_Manager_Paste_Code_Effects extends Elementor_Test_Base {
	use \Interactions_Utils;

	const EFFECT_CODE = '({ element }) => { element.dataset.pasted = "1"; }';
	const DURATION_MS = 600;

	private $manager;

	public function setUp(): void {
		parent::setUp();
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

		$this->manager = Plugin::$instance->templates_manager;
		$this->clear_code_store();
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

	private function clear_code_store(): void {
		foreach ( get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids' ] ) as $id ) {
			wp_delete_post( $id, true );
		}
	}

	private function size( int $value ): array {
		return [ '$$type' => 'size', 'value' => [ 'size' => $value, 'unit' => 'ms' ] ];
	}

	private function code_element( string $code ): array {
		$animation = $this->create_animation();
		$animation['value']['effect']['value'] = 'code';
		$animation['value']['timing_config'] = [
			'$$type' => 'timing-config',
			'value' => [ 'duration' => $this->size( self::DURATION_MS ), 'delay' => $this->size( 0 ) ],
		];
		$animation['value']['code_effect'] = $this->create_code_effect( [
			$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => $code ] ] ),
		], 0 );

		$item = $this->create_interaction_item( 'temp-code', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		return [
			'id' => 'abc1234',
			'elType' => 'e-flexbox',
			'settings' => [],
			'styles' => [],
			'elements' => [],
			'interactions' => $this->create_interactions_list( [ $item ] ),
		];
	}

	private function paste( array $elements, bool $with_code ) {
		$document = $this->factory()->documents->create_and_get();

		return $this->manager->import_from_json( [
			'editor_post_id' => $document->get_id(),
			'elements' => wp_json_encode( $elements ),
			'with_code' => $with_code ? 'true' : 'false',
		] );
	}

	private function items( array $result ): array {
		return Interactions_Decoder::get_items( $result[0]['interactions'] ?? null );
	}

	public function test_import_from_json__keeps_code_when_an_author_confirms() {
		// Act
		$result = $this->paste( [ $this->code_element( self::EFFECT_CODE ) ], true );

		// Assert
		$this->assertCount( 1, $this->items( $result ) );
		$this->assertTrue( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::EFFECT_CODE ) ) );
		$this->assertStringContainsString( 'code-ref', wp_json_encode( $result ) );
	}

	public function test_import_from_json__removes_code_when_an_author_declines() {
		// Act
		$result = $this->paste( [ $this->code_element( self::EFFECT_CODE ) ], false );

		// Assert
		$this->assertCount( 0, $this->items( $result ) );
		$this->assertFalse( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::EFFECT_CODE ) ) );
	}

	public function test_import_from_json__removes_code_for_a_user_who_cannot_author_even_when_confirmed() {
		// Arrange
		$this->revoke_unfiltered_html();

		// Act
		$result = $this->paste( [ $this->code_element( self::EFFECT_CODE ) ], true );

		// Assert
		$this->assertCount( 0, $this->items( $result ) );
		$this->assertFalse( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::EFFECT_CODE ) ) );
	}

	public function test_import_from_json__removes_references_to_code_this_site_does_not_have() {
		// Arrange
		$element = Code_Effect_Code_Refs::store_in_elements( [ $this->code_element( self::EFFECT_CODE ) ] );
		$this->clear_code_store();

		// Act
		$result = $this->paste( $element, true );

		// Assert
		$this->assertCount( 0, $this->items( $result ) );
	}

	public function test_inline_code_effects__returns_code_for_an_author() {
		// Arrange
		$elements = Code_Effect_Code_Refs::store_in_elements( [ $this->code_element( self::EFFECT_CODE ) ] );

		// Act
		$result = $this->manager->inline_code_effects( [ 'elements' => wp_json_encode( $elements ) ] );

		// Assert
		$this->assertStringNotContainsString( 'code-ref', wp_json_encode( $result ) );
	}

	public function test_inline_code_effects__keeps_references_for_a_user_who_cannot_author() {
		// Arrange
		$elements = Code_Effect_Code_Refs::store_in_elements( [ $this->code_element( self::EFFECT_CODE ) ] );
		$this->revoke_unfiltered_html();

		// Act
		$result = $this->manager->inline_code_effects( [ 'elements' => wp_json_encode( $elements ) ] );

		// Assert
		$this->assertStringContainsString( 'code-ref', wp_json_encode( $result ) );
	}
}
