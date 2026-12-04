<?php

namespace Elementor\Modules\AtomicWidgets\Controls\Types;

use Elementor\Modules\AtomicWidgets\Controls\Base\Atomic_Control_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Svg_Control extends Atomic_Control_Base {
	private string $control_variant = 'default';

	public function get_type(): string {
		return 'svg-media';
	}

	public function set_control_variant( string $control_variant ): self {
		$this->control_variant = $control_variant;

		return $this;
	}

	public function get_props(): array {
		return [
			'type' => $this->get_type(),
			'controlVariant' => $this->control_variant,
		];
	}
}
