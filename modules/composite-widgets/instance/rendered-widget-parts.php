<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The parts of the widget copies that are being rendered. A part doesn't know its widget and renders after the
 * root, so the root's closed structure is walked once, before anything that reads it on `before_render`.
 */
class Rendered_Widget_Parts {
	const INDEX_PRIORITY = 5;
	const RELEASE_PRIORITY = 20;

	/** @var array<string, array{widget_id: string, parts: array<string, string>}> Root element id => its widget, and part names by element id. */
	private array $copies = [];

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->index_root( $element ), self::INDEX_PRIORITY );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->release_root( $element ), self::RELEASE_PRIORITY );
	}

	/**
	 * @return array<string, string> Part names by element id, in document order.
	 */
	public function get_parts( string $root_id ): array {
		return $this->copies[ $root_id ]['parts'] ?? [];
	}

	/**
	 * @return array{widget_id: string, part: string}|null
	 */
	public function find( string $element_id ): ?array {
		foreach ( $this->copies as $copy ) {
			if ( isset( $copy['parts'][ $element_id ] ) ) {
				return [
					'widget_id' => $copy['widget_id'],
					'part' => $copy['parts'][ $element_id ],
				];
			}
		}

		return null;
	}

	private function index_root( Element_Base $element ): void {
		$data = $element->get_data();
		$marker = Widget_Markers::sanitize_widget( $data[ Widget_Markers::WIDGET_KEY ] ?? null );

		if ( empty( $marker ) ) {
			return;
		}

		$parts = [];

		Template_Parts::walk( $data, function ( array &$part_element, string $part ) use ( &$parts ) {
			if ( is_string( $part_element['id'] ?? null ) ) {
				$parts[ $part_element['id'] ] = $part;
			}
		} );

		$this->copies[ $element->get_id() ] = [
			'widget_id' => $marker['id'],
			'parts' => $parts,
		];
	}

	private function release_root( Element_Base $element ): void {
		unset( $this->copies[ $element->get_id() ] );
	}
}
