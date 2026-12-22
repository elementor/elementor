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
