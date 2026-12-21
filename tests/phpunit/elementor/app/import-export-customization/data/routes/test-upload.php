<?php

namespace Elementor\Tests\Phpunit\Elementor\App\ImportExportCustomization\Data\Routes;

use Elementor\App\Modules\ImportExportCustomization\Data\Controller;
use Elementor\App\Modules\ImportExportCustomization\Module as ImportExportCustomizationModule;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Upload extends Elementor_Test_Base {

	const KIT_FILE_URL = 'https://example.com/kit.zip';

	const CLOUD_SOURCE = 'cloud';

	const CLOUD_KIT_ID = '123';

	private $original_component;

	private $rest_api_initialized = false;

	private $kit_result_filter_calls = [];

	private $cloud_kit_result_filter_calls = [];

	public function setUp(): void {
		parent::setUp();

		$this->original_component = Plugin::$instance->app->get_component( 'import-export-customization' );

		Plugin::$instance->app->add_component( 'import-export-customization', new ImportExportCustomizationModule() );

		$this->kit_result_filter_calls = [];

		remove_all_filters( 'elementor/import/kit/result' );
		add_filter( 'elementor/import/kit/result', function ( $result ) {
			$this->kit_result_filter_calls[] = $result;

			return new \WP_Error( 'kit_download_skipped', 'Kit download skipped' );
		} );

		$this->cloud_kit_result_filter_calls = [];

		remove_all_filters( 'elementor/import/kit/result/' . self::CLOUD_SOURCE );
		add_filter( 'elementor/import/kit/result/' . self::CLOUD_SOURCE, function ( $result ) {
			$this->cloud_kit_result_filter_calls[] = $result;

			return new \WP_Error( 'kit_download_skipped', 'Kit download skipped' );
		} );
	}

	public function tearDown(): void {
		if ( $this->original_component ) {
			Plugin::$instance->app->add_component( 'import-export-customization', $this->original_component );
		}

		if ( $this->rest_api_initialized ) {
			remove_all_filters( 'rest_api_init' );
			$this->rest_api_initialized = false;
		}

		parent::tearDown();
	}

	public function test_upload_from_url__returns_forbidden_without_kit_library_nonce() {
		// Arrange
		$this->init_rest_api();
		$this->act_as_admin();

		// Act
		$response = $this->send_upload_request( [ 'file_url' => self::KIT_FILE_URL ] );

		// Assert
		$this->assertEquals( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertEquals( 'invalid_kit_library_nonce', $response->get_data()['data']['code'] );
		$this->assertEmpty( $this->kit_result_filter_calls );
	}

	public function test_upload_from_url__returns_forbidden_with_wrong_kit_library_nonce() {
		// Arrange
		$this->init_rest_api();
		$this->act_as_admin();

		// Act
		$response = $this->send_upload_request( [
			'file_url' => self::KIT_FILE_URL,
			'e_kit_library_nonce' => wp_create_nonce( 'another-action' ),
		] );

		// Assert
		$this->assertEquals( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertEmpty( $this->kit_result_filter_calls );
	}

	public function test_upload_from_url__fetches_kit_with_valid_kit_library_nonce() {
		// Arrange
		$this->init_rest_api();
		$this->act_as_admin();

		// Act
		$response = $this->send_upload_request( [
			'file_url' => self::KIT_FILE_URL,
			'e_kit_library_nonce' => wp_create_nonce( 'kit-library-import' ),
		] );

		// Assert
		$this->assertNotEquals( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertCount( 1, $this->kit_result_filter_calls );
		$this->assertEquals( self::KIT_FILE_URL, $this->kit_result_filter_calls[0]['file_url'] );
	}

	public function test_upload_from_source__returns_forbidden_without_kit_library_nonce() {
		// Arrange
		$this->init_rest_api();
		$this->act_as_admin();

		// Act
		$response = $this->send_upload_request( [
			'source' => self::CLOUD_SOURCE,
			'kit_id' => self::CLOUD_KIT_ID,
		] );

		// Assert
		$this->assertEquals( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertEquals( 'invalid_kit_library_nonce', $response->get_data()['data']['code'] );
		$this->assertEmpty( $this->cloud_kit_result_filter_calls );
	}

	public function test_upload_from_source__fetches_kit_with_valid_kit_library_nonce() {
		// Arrange
		$this->init_rest_api();
		$this->act_as_admin();

		// Act
		$response = $this->send_upload_request( [
			'source' => self::CLOUD_SOURCE,
			'kit_id' => self::CLOUD_KIT_ID,
			'e_kit_library_nonce' => wp_create_nonce( 'kit-library-import' ),
		] );

		// Assert
		$this->assertNotEquals( \WP_Http::FORBIDDEN, $response->get_status() );
		$this->assertCount( 1, $this->cloud_kit_result_filter_calls );
		$this->assertEquals( self::CLOUD_KIT_ID, $this->cloud_kit_result_filter_calls[0]['kit_id'] );
	}

	private function init_rest_api() {
		if ( ! $this->rest_api_initialized ) {
			do_action( 'rest_api_init' );
			$this->rest_api_initialized = true;
		}
	}

	private function send_upload_request( array $params ) {
		$request = new \WP_REST_Request(
			'POST',
			'/' . Controller::API_NAMESPACE . '/' . Controller::API_BASE . '/upload'
		);

		foreach ( $params as $key => $value ) {
			$request->set_param( $key, $value );
		}

		return rest_do_request( $request );
	}
}
