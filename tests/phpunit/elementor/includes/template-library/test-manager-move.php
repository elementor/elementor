<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\TemplateLibrary\Manager;
use ElementorEditorTesting\Elementor_Test_Base;

class Elementor_Test_Manager_Move extends Elementor_Test_Base {
	const CLOUD_TEMPLATE_ID = 501;
	const SECOND_CLOUD_TEMPLATE_ID = 502;
	const LOCAL_TEMPLATE_ID = 601;
	const SECOND_LOCAL_TEMPLATE_ID = 602;
	const INVALID_TEMPLATE_TYPE = 'not-a-template-type';

	private Manager $manager;
	private array $original_sources;
	private $cloud_source;

	public function setUp(): void {
		parent::setUp();
		$this->act_as_admin();

		$this->manager = self::elementor()->templates_manager;
		$this->cloud_source = $this->getMockBuilder( 'Elementor\TemplateLibrary\Source_Cloud' )
			->onlyMethods( [ 'get_id', 'format_args_for_single_action', 'format_args_for_bulk_action', 'delete_template', 'bulk_delete_items' ] )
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

	private function move_args( string $type ): array {
		return [
			'source' => [ 'local' ],
			'from_source' => 'cloud',
			'from_template_id' => self::CLOUD_TEMPLATE_ID,
			'type' => $type,
			'title' => 'Moved',
			'content' => [],
			'page_settings' => [],
		];
	}

	public function test_move_template__keeps_original_when_save_fails() {
		// Arrange
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args( self::INVALID_TEMPLATE_TYPE ) );
		$this->cloud_source->expects( $this->never() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args( self::INVALID_TEMPLATE_TYPE ) );

		// Assert
		$this->assertWPError( $result );
	}

	public function test_move_template__keeps_original_when_formatting_fails() {
		// Arrange
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( new \WP_Error( 'template_error', 'Unable to format template args.' ) );
		$this->cloud_source->expects( $this->never() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args( 'page' ) );

		// Assert
		$this->assertWPError( $result );
	}

	public function test_move_template__deletes_original_after_successful_save() {
		// Arrange
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( $this->move_args( 'page' ) );
		$this->cloud_source->expects( $this->once() )->method( 'delete_template' );

		// Act
		$result = $this->manager->move_template( $this->move_args( 'page' ) );

		// Assert
		$this->assertNotWPError( $result );
	}

	public function test_copy_template__returns_error_when_formatting_fails() {
		// Arrange
		$this->cloud_source->method( 'format_args_for_single_action' )->willReturn( new \WP_Error( 'template_error', 'Unable to format template args.' ) );

		// Act
		$result = $this->manager->copy_template( $this->move_args( 'page' ) );

		// Assert
		$this->assertWPError( $result );
	}

	public function test_bulk_move_templates__deletes_only_saved_originals() {
		// Arrange
		$valid = array_merge( $this->move_args( 'page' ), [ 'source_template_id' => self::CLOUD_TEMPLATE_ID ] );
		$invalid = array_merge( $this->move_args( self::INVALID_TEMPLATE_TYPE ), [ 'source_template_id' => self::SECOND_CLOUD_TEMPLATE_ID ] );
		$this->cloud_source->method( 'format_args_for_bulk_action' )->willReturn( [ $valid, $invalid ] );
		$this->cloud_source->expects( $this->once() )
			->method( 'bulk_delete_items' )
			->with( [ self::CLOUD_TEMPLATE_ID ] );

		// Act
		$this->manager->bulk_move_templates( [
			'source' => [ 'local' ],
			'from_source' => 'cloud',
			'from_template_id' => [ self::CLOUD_TEMPLATE_ID, self::SECOND_CLOUD_TEMPLATE_ID ],
		] );
	}

	public function test_bulk_move_templates__keeps_originals_when_nothing_saved() {
		// Arrange
		$invalid = array_merge( $this->move_args( self::INVALID_TEMPLATE_TYPE ), [ 'source_template_id' => self::CLOUD_TEMPLATE_ID ] );
		$this->cloud_source->method( 'format_args_for_bulk_action' )->willReturn( [ $invalid ] );
		$this->cloud_source->expects( $this->never() )->method( 'bulk_delete_items' );

		// Act
		$this->manager->bulk_move_templates( [
			'source' => [ 'local' ],
			'from_source' => 'cloud',
			'from_template_id' => [ self::CLOUD_TEMPLATE_ID ],
		] );
	}

	public function test_bulk_move_templates__deletes_originals_after_cloud_bulk_create() {
		// Arrange
		$local_source = $this->getMockBuilder( 'Elementor\TemplateLibrary\Source_Local' )
			->onlyMethods( [ 'get_id', 'format_args_for_bulk_action', 'bulk_delete_items' ] )
			->disableOriginalConstructor()
			->getMock();
		$local_source->method( 'get_id' )->willReturn( 'local' );
		$local_source->method( 'format_args_for_bulk_action' )->willReturn( [
			[ 'source_template_id' => self::LOCAL_TEMPLATE_ID ],
			[ 'source_template_id' => self::SECOND_LOCAL_TEMPLATE_ID ],
		] );
		$local_source->expects( $this->once() )
			->method( 'bulk_delete_items' )
			->with( [ self::LOCAL_TEMPLATE_ID, self::SECOND_LOCAL_TEMPLATE_ID ] );

		$cloud_source = $this->getMockBuilder( 'Elementor\TemplateLibrary\Source_Cloud' )
			->onlyMethods( [ 'get_id', 'validate_quota', 'save_bulk_items' ] )
			->disableOriginalConstructor()
			->getMock();
		$cloud_source->method( 'get_id' )->willReturn( 'cloud' );
		$cloud_source->method( 'validate_quota' )->willReturn( true );
		$cloud_source->method( 'save_bulk_items' )->willReturn( [
			[ 'id' => self::CLOUD_TEMPLATE_ID ],
			[ 'id' => self::SECOND_CLOUD_TEMPLATE_ID ],
		] );

		$property = new \ReflectionProperty( $this->manager, '_registered_sources' );
		$property->setAccessible( true );
		$property->setValue( $this->manager, array_merge( $this->original_sources, [
			'local' => $local_source,
			'cloud' => $cloud_source,
		] ) );

		// Act
		$this->manager->bulk_move_templates( [
			'source' => [ 'cloud' ],
			'from_source' => 'local',
			'from_template_id' => [ self::LOCAL_TEMPLATE_ID, self::SECOND_LOCAL_TEMPLATE_ID ],
		] );
	}
}
