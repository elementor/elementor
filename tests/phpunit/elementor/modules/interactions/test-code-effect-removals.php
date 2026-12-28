<?php
namespace Elementor\Tests\Phpunit\Elementor\Modules\Interactions;

use Elementor\Modules\Interactions\Code_Effect_Authoring;
use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Code_Effect_Removals;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Modules\Interactions\Validation;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/utils.php';

class Test_Code_Effect_Removals extends Elementor_Test_Base {
	use \Interactions_Utils;

	const DURATION_MS = 600;

	public function setUp(): void {
		parent::setUp();
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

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

	private function document_with_code_effects( int $count ): array {
		$items = [];

		for ( $i = 0; $i < $count; $i++ ) {
			$animation = $this->create_animation();
			$animation['value']['effect']['value'] = 'code';
			$animation['value']['timing_config'] = [
				'$$type' => 'timing-config',
				'value' => [ 'duration' => $this->size( self::DURATION_MS ), 'delay' => $this->size( 0 ) ],
			];
			$animation['value']['code_effect'] = $this->create_code_effect( [
				$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => "({ element }) => { element.dataset.n = '$i'; }" ] ] ),
			], 0 );

			$items[] = $this->create_interaction_item( "temp-$i", [
				'trigger' => $this->create_trigger( 'load' ),
				'animation' => $animation,
			] );
		}

		return [ 'elements' => [ [
			'id' => 'abc1234',
			'elType' => 'e-flexbox',
			'elements' => [],
			'interactions' => $this->create_interactions_list( $items ),
		] ] ];
	}

	public function test_validation__counts_code_effects_removed_for_a_user_who_cannot_author() {
		// Arrange
		$this->revoke_unfiltered_html();
		$validation = new Validation();

		// Act
		$validation->sanitize( $this->document_with_code_effects( 2 ) );

		// Assert
		$this->assertSame( 2, $validation->get_stripped_count() );
	}

	public function test_validation__counts_unknown_code_removed_from_an_authoring_save() {
		// Arrange
		$document = $this->document_with_code_effects( 1 );
		$document['elements'] = Code_Effect_Code_Refs::store_in_elements( $document['elements'] );
		foreach ( get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids' ] ) as $id ) {
			wp_delete_post( $id, true );
		}
		$validation = new Validation();

		// Act
		Code_Effect_Authoring::run( fn () => $validation->sanitize( $document ) );

		// Assert
		$this->assertSame( 1, $validation->get_stripped_count() );
	}

	public function test_validation__counts_nothing_when_nothing_is_removed() {
		// Arrange
		$validation = new Validation();
		$document = $this->document_with_code_effects( 1 );
		$document['elements'][0]['interactions'] = $this->create_interactions_list( [] );

		// Act
		$validation->sanitize( $document );

		// Assert
		$this->assertSame( 0, $validation->get_stripped_count() );
	}
}
