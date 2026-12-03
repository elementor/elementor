<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Builders;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Preset implements Style_Field {
	private string $id;
	private string $label = '';
	private string $default = '';

	/** @var Preset_Option[] */
	private array $options = [];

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
	 * The option a new copy starts with, and the fallback for a stored option that no longer exists.
	 */
	public function default( string $option_id ): self {
		$this->default = $option_id;
		return $this;
	}

	/**
	 * @param Preset_Option[] $options
	 */
	public function options( array $options ): self {
		$this->options = $options;
		return $this;
	}

	public function build(): array {
		return [
			'id' => $this->id,
			'label' => $this->label,
			'default' => $this->default,
			'options' => array_map( fn ( Preset_Option $option ) => $option->build(), $this->options ),
		];
	}
}
