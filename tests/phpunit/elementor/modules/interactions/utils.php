<?php

trait Interactions_Utils {
	public function create_animation( array $details = [] ) {
		return [
			'$$type' => 'animation-preset-props',
			'value' => [
				'effect' => [
					'$$type' => 'string',
					'value' => $details['effect'] ?? 'fade',
				],

				'type' => [
					'$$type' => 'string',
					'value' => $details['type'] ?? 'in',
				],

				'direction' => [
					'$$type' => 'string',
					'value' => $details['direction'] ?? '',
				],

				'timing_config' => [
					'$$type' => 'timing-config',
					'value' => [
						'duration' => [
							'$$type' => 'number',
							'value' => $details['duration'] ?? 600,
						],
					],
					'delay' => [
						'$$type' => 'number',
						'value' => $details['delay'] ?? 0,
					],
				],

				'config' => [
					'$$type' => 'config',
					'value' => $details['config'] ?? [],
				],
			],
		];
	}

	public function create_breakpoints( array $excluded_breakpoints = [] ) {
		$excluded = array_map( function( $breakpoint ) {
			return [
				'$$type' => 'string',
				'value' => $breakpoint,
			];
		}, $excluded_breakpoints );

		return [
			'$$type' => 'interaction-breakpoints',
			'value' => [
				'excluded' => $excluded,
			],
		];
	}

	public function create_trigger( string $trigger = 'load' ) {
		return [
			'$$type' => 'string',
			'value' => $trigger,
		];
	}

	public function create_interaction_item( string $interaction_id, array $details ) {
		$prop_value = [];

		if ( isset( $details['trigger'] ) ) {
			$prop_value['trigger'] = $details['trigger'];
		}

		if ( isset( $details['animation'] ) ) {
			$prop_value['animation'] = $details['animation'];
		}

		if ( isset( $details['breakpoints'] ) ) {
			$prop_value['breakpoints'] = $details['breakpoints'];
		}

		$prop_value['interaction_id'] = [
			'$$type' => 'string',
			'value' => $interaction_id,
		];

		return [
			'$$type' => 'interaction-item',
			'value' => $prop_value,
		];
	}

	public function create_interactions_list_array( array $interactions ) {
		return [
			'items' => $interactions,
			'version' => 1,
		];
	}

	public function create_interactions_list( array $interactions ) {
		return json_encode( $this->create_interactions_list_array( $interactions ) );
	}

	public function create_code_effect_param( array $overrides = [] ) {
		$value = array_merge( [
			'key' => [ '$$type' => 'string', 'value' => 'scale' ],
			'label' => [ '$$type' => 'string', 'value' => 'Scale' ],
			'control' => [ '$$type' => 'string', 'value' => 'size' ],
			'value' => [ '$$type' => 'size', 'value' => [ 'size' => 1.2, 'unit' => 'px' ] ],
			'default' => [ '$$type' => 'size', 'value' => [ 'size' => 1.1, 'unit' => 'px' ] ],
			'min' => [ '$$type' => 'number', 'value' => 1 ],
			'max' => [ '$$type' => 'number', 'value' => 2 ],
			'step' => [ '$$type' => 'number', 'value' => 0.05 ],
			'units' => [ '$$type' => 'string-array', 'value' => [ [ '$$type' => 'string', 'value' => 'px' ] ] ],
		], $overrides );

		return [
			'$$type' => 'code-effect-param',
			'value' => $value,
		];
	}

	public function create_code_effect_option( array $overrides = [], ?array $params = null ) {
		$params = $params ?? [ $this->create_code_effect_param() ];

		$value = array_merge( [
			'name' => [ '$$type' => 'string', 'value' => 'Spring scale on click' ],
			'fx_version' => [ '$$type' => 'number', 'value' => 1 ],
			'code' => [ '$$type' => 'code', 'value' => '({ element, params, fx }) => { fx.animate( element, { scale: params.scale } ); }' ],
			'params' => [ '$$type' => 'code-effect-params', 'value' => $params ],
		], $overrides );

		return [
			'$$type' => 'code-effect-option',
			'value' => $value,
		];
	}

	public function create_code_effect( ?array $options = null, $selected = null ) {
		$options = $options ?? [ $this->create_code_effect_option() ];

		$value = [
			'options' => [ '$$type' => 'code-effect-options', 'value' => $options ],
		];

		if ( null !== $selected ) {
			$value['selected'] = [ '$$type' => 'number', 'value' => $selected ];
		}

		return [
			'$$type' => 'code-effect',
			'value' => $value,
		];
	}

	public function create_code_effect_ref( string $ref = 'effect-1', ?array $params = null ): array {
		$value = [ 'ref' => [ '$$type' => 'string', 'value' => $ref ] ];

		if ( null !== $params ) {
			$value['params'] = [ '$$type' => 'code-effect-params', 'value' => $params ];
		}

		return [
			'$$type' => 'code-effect-ref',
			'value' => $value,
		];
	}
}
