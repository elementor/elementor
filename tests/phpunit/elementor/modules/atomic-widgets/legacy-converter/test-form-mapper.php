<?php

namespace Elementor\Testing\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Report;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Converter;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Form_Mapper;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The Pro form: these run where Elementor Pro registers the legacy form and the atomic form elements, and skip in Core.
 */
class Test_Form_Mapper extends Elementor_Test_Base {
	public function set_up() {
		parent::set_up();

		if ( ! Plugin::$instance->widgets_manager->get_widget_types( 'form' ) ) {
			$this->markTestSkipped( 'The form widget needs Elementor Pro' );
		}

		foreach ( Form_Mapper::REQUIRED_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) ) {
				$this->markTestSkipped( sprintf( 'The %s element is not registered', $type ) );
			}
		}
	}

	public function test_map__builds_a_form_with_a_column_per_field() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'form_fields' => [
				[
					'_id' => 'name',
					'custom_id' => 'name',
					'field_type' => 'text',
					'field_label' => 'Name',
					'required' => 'true',
					'width' => '50',
				],
				[
					'_id' => 'email',
					'custom_id' => 'email',
					'field_type' => 'email',
					'field_label' => 'Email',
					'width' => '50',
				],
				[
					'_id' => 'message',
					'custom_id' => 'message',
					'field_type' => 'textarea',
					'field_label' => 'Message',
				],
			],
			'button_text' => 'Send',
			'submit_actions' => [ 'email' ],
		] );

		// Assert.
		$this->assertSame( 'e-form', $node['elType'] );
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'], 'The email action is reported for a check' );

		$fields = array_values( array_filter( $node['elements'], fn( $child ) => 'e-flexbox' === $child['elType'] ) );
		$this->assertGreaterThanOrEqual( 4, count( $fields ), 'Three fields and the submit row' );

		$inputs = $this->collect( $node, 'widgetType' );
		$this->assertSame( 2, count( array_keys( $inputs, 'e-form-input', true ) ) );
		$this->assertContains( 'e-form-textarea', $inputs );
		$this->assertContains( 'e-form-submit-button', $inputs );
		$this->assertSame( 3, count( array_keys( $inputs, 'e-form-label', true ) ) );

		$this->assertStringContainsString( '"Name"', wp_json_encode( $this->first( $node, 'e-form-label' )['settings'] ) );
		$this->assertStringContainsString( '50', $this->column_width( $fields[0] ), 'The first field keeps its legacy half width' );
	}

	public function test_map__notes_unsupported_fields_and_actions() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'form_fields' => [
				[
					'_id' => 'a',
					'custom_id' => 'a',
					'field_type' => 'text',
					'field_label' => 'A',
				],
				[
					'_id' => 'r',
					'custom_id' => 'r',
					'field_type' => 'recaptcha_v3',
				],
			],
			'submit_actions' => [ 'redirect', 'popup' ],
		] );

		// Assert.
		$this->assertSame( 'e-form', $node['elType'] );
		$this->assertSame( Conversion_Report::PARTIAL, $entry['status'] );
		$notes = implode( ' | ', $entry['notes'] );
		$this->assertStringContainsString( 'recaptcha_v3', $notes );
		$this->assertStringContainsString( 'popup', $notes );
	}

	public function test_map__keeps_field_ids_requirements_and_upload_restrictions() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'form_fields' => [
				[
					'_id' => 'a1b2c3d',
					'custom_id' => '',
					'field_type' => 'text',
					'field_label' => 'First',
				],
				[
					'_id' => 'e4f5g6h',
					'custom_id' => '',
					'field_type' => 'text',
					'field_label' => 'Second',
				],
				[
					'_id' => 'up',
					'custom_id' => 'cv',
					'field_type' => 'upload',
					'field_label' => 'CV',
					'file_types' => 'pdf, doc',
					'file_sizes' => '2',
					'allow_multiple_upload' => 'yes',
					'max_files' => '3',
					'attachment_type' => 'attach',
				],
				[
					'_id' => 'ch',
					'custom_id' => 'choice',
					'field_type' => 'radio',
					'field_label' => 'Choice',
					'field_options' => "Yes\nNo",
					'required' => 'true',
				],
				[
					'_id' => 'ok',
					'custom_id' => 'terms',
					'field_type' => 'acceptance',
					'acceptance_text' => 'I agree',
					'checked_by_default' => 'true',
				],
				[
					'_id' => 'empty',
					'custom_id' => 'note',
					'field_type' => 'html',
					'field_html' => '  ',
				],
			],
			'submit_actions' => [],
		] );

		// Assert.
		$this->assertSame( 'e-form', $node['elType'] );

		$ids = array_map( fn( $input ) => $input['settings']['_cssid']['value'] ?? null, $this->all( $node, 'e-form-input' ) );
		$this->assertSame( [ 'form-field-a1b2c3d', 'form-field-e4f5g6h' ], $ids, 'A blank custom id falls back to the repeater id' );

		$upload = $this->first( $node, 'e-form-file-upload' )['settings'];
		$this->assertSame( 'pdf, doc', $upload['file-types']['value'] );
		$this->assertSame( 2.0, (float) $upload['max-file-size']['value'] );
		$this->assertSame( 3, (int) $upload['max-files']['value'] );
		$this->assertTrue( $upload['multiple']['value'] );
		$this->assertSame( 'attach', $upload['attachment-type']['value'] );

		$radios = $this->all( $node, 'e-form-radio-button' );
		$this->assertCount( 2, $radios );
		$this->assertTrue( $radios[0]['settings']['required']['value'], 'A required radio group stays required' );

		$acceptance = $this->first( $node, 'e-form-checkbox' )['settings'];
		$this->assertTrue( $acceptance['checked']['value'] );
		$this->assertTrue( $acceptance['has-default-value']['value'] );

		foreach ( $this->all( $node, 'e-paragraph' ) as $paragraph ) {
			$this->assertNotEquals( '', trim( (string) ( $paragraph['settings']['paragraph']['value'] ?? '' ) ), 'An empty HTML field is left out; the messages keep their text' );
		}

		$this->assertArrayNotHasKey( 'actions-after-submit', $node['settings'], 'An empty action list is dropped, as a save would drop it' );
		$this->assertNotContains( 'Check the email action settings (recipient, subject) on the new form', $entry['notes'] );
		$this->assertContains( 'The form had no action after submit; the new form falls back to the email action', $entry['notes'] );
	}

	public function test_map__marks_required_labels_only_when_mark_required_is_on() {
		$fields = [
			[
				'_id' => 'a',
				'custom_id' => 'a',
				'field_type' => 'text',
				'field_label' => 'Name',
				'required' => 'true',
			],
			[
				'_id' => 'b',
				'custom_id' => 'b',
				'field_type' => 'email',
				'field_label' => 'Email',
			],
		];

		// Act.
		[ $marked ] = $this->convert( [
			'form_fields' => $fields,
			'mark_required' => 'yes',
		] );
		[ $plain ] = $this->convert( [ 'form_fields' => $fields ] );

		// Assert.
		$this->assertSame( [ 'Name' . Form_Mapper::REQUIRED_MARK, 'Email' ], $this->label_texts( $marked ), 'Only the required label gets the asterisk' );
		$this->assertSame( [ 'Name', 'Email' ], $this->label_texts( $plain ), 'No asterisk when the switch is off' );
	}

	private function label_texts( array $node ): array {
		$texts = [];

		if ( 'e-form-label' === ( $node['widgetType'] ?? '' ) ) {
			$texts[] = $node['settings']['text']['value'];
		}

		foreach ( $node['elements'] ?? [] as $child ) {
			$texts = array_merge( $texts, $this->label_texts( $child ) );
		}

		return $texts;
	}

	public function test_map__uses_the_legacy_email_action_when_the_setting_is_missing() {
		// Act.
		[ $node, $entry ] = $this->convert( [
			'form_fields' => [
				[
					'_id' => 'a',
					'custom_id' => 'a',
					'field_type' => 'text',
					'field_label' => 'A',
				],
			],
		] );

		// Assert.
		$this->assertSame( [ 'email' ], array_column( $node['settings']['actions-after-submit']['value'], 'value' ) );
		$this->assertContains( 'Check the email action settings (recipient, subject) on the new form', $entry['notes'] );
	}

	public function test_map__keeps_a_form_without_fields_legacy_with_a_note() {
		// Act.
		[ $node, $entry ] = $this->convert( [ 'form_fields' => [] ] );

		// Assert.
		$this->assertSame( 'form', $node['widgetType'] );
		$this->assertSame( Conversion_Report::KEPT_LEGACY, $entry['status'] );
		$this->assertContains( 'The form has no fields', $entry['notes'] );
	}

	private function convert( array $settings ): array {
		$result = Legacy_Converter::make()->convert( [
			[
				'id' => 'f1',
				'elType' => 'widget',
				'widgetType' => 'form',
				'settings' => $settings,
				'elements' => [],
			],
		] );

		return [ $result['elements'][0], $result['report']['entries'][0] ];
	}

	private function collect( array $node, string $key ): array {
		$values = isset( $node[ $key ] ) ? [ $node[ $key ] ] : [];

		foreach ( $node['elements'] ?? [] as $child ) {
			$values = array_merge( $values, $this->collect( $child, $key ) );
		}

		return $values;
	}

	/**
	 * @return array<int, array> every node of the type, in document order.
	 */
	private function all( array $node, string $type ): array {
		$found = $type === ( $node['widgetType'] ?? $node['elType'] ?? '' ) ? [ $node ] : [];

		foreach ( $node['elements'] ?? [] as $child ) {
			$found = array_merge( $found, $this->all( $child, $type ) );
		}

		return $found;
	}

	private function first( array $node, string $type ): ?array {
		if ( $type === ( $node['widgetType'] ?? $node['elType'] ?? '' ) ) {
			return $node;
		}

		foreach ( $node['elements'] ?? [] as $child ) {
			$found = $this->first( $child, $type );

			if ( $found ) {
				return $found;
			}
		}

		return null;
	}

	private function column_width( array $field ): string {
		$style = reset( $field['styles'] );

		foreach ( $style['variants'] ?? [] as $variant ) {
			if ( isset( $variant['props']['width'] ) ) {
				return wp_json_encode( $variant['props']['width'] );
			}
		}

		return '';
	}
}
