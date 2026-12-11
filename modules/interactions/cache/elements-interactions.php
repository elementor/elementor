<?php

namespace Elementor\Modules\Interactions\Cache;

use Elementor\Modules\Interactions\Interactions_Decoder;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Elements_Interactions {
	private $map;

	public function __construct() {
		$this->map = [];
	}

	public function all() {
		return $this->map;
	}

	public function parse_from( array $payload ) {
		if ( ! isset( $payload['elements'] ) || ! is_array( $payload['elements'] ) ) {
			return;
		}

		$elements = $payload['elements'];

		if ( empty( $elements ) ) {
			return;
		}

		foreach ( $elements as $element ) {
			$element_id = $this->extract_element_id( $element );
			$interactions = $this->extract_interactions( $element );

			if ( $element_id && $interactions ) {
				$this->map[ $element_id ] = $interactions;
			}

			$this->parse_from( $element );
		}
	}

	private function extract_element_id( array $element ) {
		if ( ! isset( $element['id'] ) || empty( $element['id'] ) ) {
			return null;
		}
		return $element['id'];
	}

	private function extract_interactions( $element ) {
		if ( ! isset( $element['interactions'] ) ) {
			return null;
		}

		$interactions_value = Interactions_Decoder::decode( $element['interactions'] );

		if ( ! is_array( $interactions_value ) ) {
			return null;
		}

		if ( ! isset( $interactions_value['items'] ) || ! is_array( $interactions_value['items'] ) ) {
			return null;
		}

		return $interactions_value['items'];
	}
}
