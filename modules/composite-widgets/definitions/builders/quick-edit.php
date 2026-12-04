<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Quick_Edit implements Style_Field {
	private string $style_prop;
	private string $label = '';

	/** @var string[] */
	private array $targets = [];

	public static function make( string $style_prop ): self {
		return new self( $style_prop );
	}

	private function __construct( string $style_prop ) {
		$this->style_prop = $style_prop;
	}

	public function label( string $label ): self {
		$this->label = $label;
		return $this;
	}

	/**
	 * @param string[] $parts One value is written to every part, in the normal state at the current breakpoint.
	 */
	public function targets( array $parts ): self {
		$this->targets = $parts;
		return $this;
	}

	public function build(): array {
		return [
			'label' => $this->label,
			'style_prop' => $this->style_prop,
			'targets' => $this->targets,
		];
	}
}
