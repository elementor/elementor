<?php

namespace Elementor\Modules\AtomicWidgets\Styles;

use Elementor\Utils;

class Style_Variant {
	private ?string $breakpoint = null;
	private ?string $state = null;
	private ?string $custom_css = null;

	/** @var array<string, array> */
	private array $props = [];

	public static function make(): self {
		return new self();
	}

	public function set_breakpoint( string $breakpoint ): self {
		$this->breakpoint = $breakpoint;
		return $this;
	}

	public function set_state( string $state ): self {
		$this->state = $state;
		return $this;
	}

	public function set_custom_css( string $raw ): self {
		$this->custom_css = $raw;
		return $this;
	}

	public function add_prop( string $key, $value ): self {
		$this->props[ $key ] = $value;
		return $this;
	}

	public function add_props( array $props ): self {
		$this->props = array_merge( $this->props, $props );
		return $this;
	}

	public function build(): array {
		$variant = [
			'meta' => [
				'breakpoint' => $this->breakpoint,
				'state' => $this->state,
			],
			'props' => $this->props,
		];

		if ( null !== $this->custom_css && '' !== $this->custom_css ) {
			$variant['custom_css'] = [
				'raw' => Utils::encode_string( $this->custom_css ),
			];
		}

		return $variant;
	}
}
