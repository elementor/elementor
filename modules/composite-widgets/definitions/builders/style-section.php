<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Style_Section {
	private string $title;

	/** @var Style_Field[] */
	private array $fields = [];

	public static function make( string $title ): self {
		return new self( $title );
	}

	private function __construct( string $title ) {
		$this->title = $title;
	}

	/**
	 * @param Style_Field[] $fields Presets and quick edits, in panel order.
	 */
	public function fields( array $fields ): self {
		$this->fields = $fields;
		return $this;
	}

	public function build(): array {
		return [
			Style_Sections::SECTION_TITLE_KEY => $this->title,
			Style_Sections::FIELDS_KEY => array_map( fn ( Style_Field $field ) => $field->build(), $this->fields ),
		];
	}
}
