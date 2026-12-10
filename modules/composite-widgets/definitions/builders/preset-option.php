<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Preset_Option {
	private string $id;
	private string $label = '';

	/** @var array<string, array{variants: array}> */
	private array $styles = [];

	public static function make( string $id ): self {
		return new self( $id );
	}

	private function __construct( string $id ) {
		$this->id = $id;
	}

	public function label( string $label ): self {
		$this->label = $label;
		return $this;
	}

	/**
	 * Printed in the widget styles layer while the option is the copy's choice; local styles still win.
	 */
	public function style( string $part, Style_Definition $style ): self {
		$this->styles[ $part ] = [
			'variants' => $style->build( $part )['variants'],
		];

		return $this;
	}

	public function build(): array {
		return [
			'id' => $this->id,
			'label' => $this->label,
			'styles' => $this->styles,
		];
	}
}
