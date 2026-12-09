<?php

namespace Elementor\Modules\CompositeWidgets\WidgetSettings;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Parses each copy's widget settings (`widget.config`) against its widget's settings schema on save.
 * It runs on the document's save data rather than in the marker sanitizer, which also runs on every
 * load and render. Keys the widget doesn't declare are kept as the marker sanitizer left them, so a
 * setting written by a newer version survives a save here.
 */
class Widget_Config_Parser {
	private Native_Widgets $native_widgets;

	public function __construct( Native_Widgets $native_widgets ) {
		$this->native_widgets = $native_widgets;
	}

	public function register_hooks(): void {
		add_filter( 'elementor/document/save/data', fn ( $data ) => $this->parse_document( $data ) );
	}

	public function parse_document( $data ) {
		if ( ! is_array( $data ) || ! is_array( $data['elements'] ?? null ) ) {
			return $data;
		}

		$data['elements'] = Plugin::$instance->db->iterate_data(
			$data['elements'],
			fn ( $element ) => is_array( $element ) ? $this->parse_element( $element ) : $element
		);

		return $data;
	}

	/**
	 * Invalid values of declared settings are dropped instead of failing the save.
	 */
	public function parse_config( array $schema, array $config ): array {
		$declared = array_intersect_key( $config, $schema );
		$undeclared = array_diff_key( $config, $schema );

		return array_merge( $undeclared, Props_Parser::make( $schema )->parse( $declared )->unwrap() );
	}

	private function parse_element( array $element ): array {
		$marker = $element[ Widget_Markers::WIDGET_KEY ] ?? null;
		$config = is_array( $marker ) ? ( $marker[ Widget_Markers::CONFIG_KEY ] ?? null ) : null;

		if ( ! is_array( $config ) || ! is_string( $marker['id'] ?? null ) ) {
			return $element;
		}

		$schema = $this->native_widgets->get_settings_schema( $marker['id'] );

		if ( empty( $schema ) ) {
			return $element;
		}

		$parsed = $this->parse_config( $schema, $config );

		if ( empty( $parsed ) ) {
			unset( $element[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] );
		} else {
			$element[ Widget_Markers::WIDGET_KEY ][ Widget_Markers::CONFIG_KEY ] = $parsed;
		}

		return $element;
	}
}
