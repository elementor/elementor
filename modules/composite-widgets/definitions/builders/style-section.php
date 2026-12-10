<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

use Elementor\Modules\CompositeWidgets\Definitions\Style_Sections;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Style_Section {
	private string $title;

	/** @var array<Preset|Quick_Edit> */
	private array $fields = [];

	public static function make( string $title ): self {
		return new self( $title );
	}

	private function __construct( string $title ) {
		$this->title = $title;
	}

	public function preset( Preset $preset ): self {
		$this->fields[] = $preset;
		return $this;
	}

	public function quick_edit( Quick_Edit $quick_edit ): self {
		$this->fields[] = $quick_edit;
		return $this;
	}

	public function build(): array {
		return [
			Style_Sections::SECTION_TITLE_KEY => $this->title,
			Style_Sections::FIELDS_KEY => array_map( fn ( $field ) => $field->build(), $this->fields ),
		];
	}
}
