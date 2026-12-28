<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Modules\Interactions\Code_Effect_Code_Refs;
use Elementor\Modules\Interactions\Code_Effect_Source_Store;
use Elementor\Plugin;
use Elementor\TemplateLibrary\Manager;
use ElementorEditorTesting\Elementor_Test_Base;

require_once __DIR__ . '/../../modules/interactions/utils.php';

class Elementor_Test_Manager_Code_Effects extends Elementor_Test_Base {
	use \Interactions_Utils;

	const CLOUD_TEMPLATE_ID = 601;
	const SECOND_CLOUD_TEMPLATE_ID = 602;
	const EFFECT_CODE = '({ element }) => { element.dataset.cloud = "1"; }';
	const STORED_CODE_MARKER = 'element.dataset.cloud';
	const DURATION_MS = 600;

	private Manager $manager;
	private array $original_sources;
	private $cloud_source;

	public function setUp(): void {
		parent::setUp();
		$this->act_as_admin();

		if ( is_multisite() ) {
			grant_super_admin( get_current_user_id() );
		}

		$this->manager = self::elementor()->templates_manager;
		$this->cloud_source = $this->getMockBuilder( 'Elementor\TemplateLibrary\Source_Cloud' )
			->onlyMethods( [ 'get_id', 'format_args_for_single_action', 'format_args_for_bulk_action', 'delete_template', 'bulk_delete_items', 'get_data' ] )
			->disableOriginalConstructor()
			->getMock();
		$this->cloud_source->method( 'get_id' )->willReturn( 'cloud' );

		$property = new \ReflectionProperty( $this->manager, '_registered_sources' );
		$property->setAccessible( true );
		$this->original_sources = $property->getValue( $this->manager );
		$property->setValue( $this->manager, array_merge( $this->original_sources, [ 'cloud' => $this->cloud_source ] ) );
	}

	public function tearDown(): void {
		$property = new \ReflectionProperty( $this->manager, '_registered_sources' );
		$property->setAccessible( true );
		$property->setValue( $this->manager, $this->original_sources );

		parent::tearDown();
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

	private function size_timing( int $value ): array {
		return [ '$$type' => 'size', 'value' => [ 'size' => $value, 'unit' => 'ms' ] ];
	}

	private function cloud_content(): array {
		$animation = $this->create_animation();
		$animation['value']['effect']['value'] = 'code';
		$animation['value']['timing_config'] = [
			'$$type' => 'timing-config',
			'value' => [ 'duration' => $this->size_timing( self::DURATION_MS ), 'delay' => $this->size_timing( 0 ) ],
		];
		$animation['value']['code_effect'] = $this->create_code_effect( [
			$this->create_code_effect_option( [ 'code' => [ '$$type' => 'code', 'value' => self::EFFECT_CODE ] ] ),
		], 0 );

		$item = $this->create_interaction_item( 'temp-code', [
			'trigger' => $this->create_trigger( 'load' ),
			'animation' => $animation,
		] );

		return [ [
			'id' => 'abc1234',
			'elType' => 'e-flexbox',
			'settings' => [],
			'styles' => [],
			'elements' => [],
			'interactions' => $this->create_interactions_list( [ $item ] ),
		] ];
	}

	private function move_args(): array {
		return [
			'source' => [ 'local' ],
			'from_source' => 'cloud',
			'from_template_id' => self::CLOUD_TEMPLATE_ID,
			'type' => 'page',
			'title' => 'From cloud',
			'content' => $this->cloud_content(),
			'page_settings' => [],
		];
	}

	private function saved_code( $template ): ?string {
		$document = Plugin::$instance->documents->get( $template['template_id'] );
		$elements = Code_Effect_Code_Refs::inline_in_elements( $document->get_json_meta( '_elementor_data' ) );

		return $elements[0]['interactions']['items'][0]['value']['animation']['value']['code_effect']['value']['options']['value'][0]['value']['code']['value'] ?? null;
	}

	private function local_template_ids(): array {
		return get_posts( [ 'post_type' => 'elementor_library', 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids' ] );
	}

	private function clear_code_store(): void {
		foreach ( get_posts( [ 'post_type' => Code_Effect_Source_Store::POST_TYPE, 'post_status' => 'any', 'posts_per_page' => -1, 'fields' => 'ids' ] ) as $id ) {
			wp_delete_post( $id, true );
		}
	}

	public function test_copy_template__keeps_code_for_a_user_who_can_author() {
		// Arrange
		$this->clear_code_store();
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args() );

		// Act
		$result = $this->manager->copy_template( $this->move_args() );

		// Assert
		$this->assertSame( self::EFFECT_CODE, $this->saved_code( $result ) );
	}

	public function test_copy_template__leaves_code_out_for_a_user_who_cannot_author() {
		// Arrange
		$this->clear_code_store();
		$this->revoke_unfiltered_html();
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args() );

		// Act
		$result = $this->manager->copy_template( $this->move_args() );

		// Assert
		$this->assertNotWPError( $result );
		$this->assertNull( $this->saved_code( $result ) );
	}

	public function test_move_template__is_refused_for_a_user_who_cannot_author() {
		// Arrange
		$this->clear_code_store();
		$this->revoke_unfiltered_html();
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args() );
		$this->cloud_source->expects( $this->never() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args() );

		// Assert
		$this->assertWPError( $result );
	}

	public function test_move_template__keeps_code_and_deletes_original_for_a_user_who_can_author() {
		// Arrange
		$this->clear_code_store();
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args() );
		$this->cloud_source->expects( $this->once() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args() );

		// Assert
		$this->assertSame( self::EFFECT_CODE, $this->saved_code( $result ) );
	}

	public function test_get_template_data__stores_cloud_code_for_a_user_who_can_author() {
		// Arrange
		$this->clear_code_store();
		$this->cloud_source->method( 'get_data' )->willReturn( [ 'content' => $this->cloud_content() ] );

		// Act
		$data = $this->manager->get_template_data( [ 'source' => 'cloud', 'template_id' => self::CLOUD_TEMPLATE_ID ] );

		// Assert
		$this->assertTrue( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::EFFECT_CODE ) ) );
		$this->assertStringNotContainsString( self::STORED_CODE_MARKER, wp_json_encode( $data['content'] ) );
	}

	public function test_get_template_data__does_not_store_cloud_code_for_a_user_who_cannot_author() {
		// Arrange
		$this->clear_code_store();
		$this->revoke_unfiltered_html();
		$this->cloud_source->method( 'get_data' )->willReturn( [ 'content' => $this->cloud_content() ] );

		// Act
		$this->manager->get_template_data( [ 'source' => 'cloud', 'template_id' => self::CLOUD_TEMPLATE_ID ] );

		// Assert
		$this->assertFalse( Code_Effect_Source_Store::has( Code_Effect_Source_Store::hash_for( self::EFFECT_CODE ) ) );
	}

	public function test_move_template__is_refused_when_a_non_author_would_drop_code_the_site_already_stores() {
		// Arrange
		$this->clear_code_store();
		Code_Effect_Source_Store::put( self::EFFECT_CODE );
		$this->revoke_unfiltered_html();
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args() );
		$this->cloud_source->expects( $this->never() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args() );

		// Assert
		$this->assertWPError( $result );
	}

	public function test_bulk_move_templates__moves_nothing_when_a_non_author_would_drop_code() {
		// Arrange
		$this->revoke_unfiltered_html();
		$with_code = array_merge( $this->move_args(), [ 'source_template_id' => self::CLOUD_TEMPLATE_ID ] );
		$without_code = array_merge( $this->move_args(), [ 'source_template_id' => self::SECOND_CLOUD_TEMPLATE_ID, 'content' => [] ] );
		$this->cloud_source->method( 'format_args_for_bulk_action' )->willReturn( [ $without_code, $with_code ] );
		$this->cloud_source->expects( $this->never() )->method( 'bulk_delete_items' );
		$templates_before = count( $this->local_template_ids() );

		// Act
		$result = $this->manager->bulk_move_templates( [
			'source' => [ 'local' ],
			'from_source' => 'cloud',
			'from_template_id' => [ self::CLOUD_TEMPLATE_ID, self::SECOND_CLOUD_TEMPLATE_ID ],
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertCount( $templates_before, $this->local_template_ids() );
	}
}
