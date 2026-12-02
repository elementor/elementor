<?php

namespace Elementor\Modules\Interactions\Props;

use Elementor\Modules\AtomicWidgets\PropTypes\Base\Array_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Code_Effect_Options_Prop_Type extends Array_Prop_Type {
	const MIN_OPTIONS = 1;
	const MAX_OPTIONS = 3;

	public static function get_key(): string {
		return 'code-effect-options';
	}

	protected function define_item_type(): Prop_Type {
		return Code_Effect_Option_Prop_Type::make();
	}

	protected function validate_value( $value ): bool {
		if ( ! parent::validate_value( $value ) ) {
			return false;
		}

		return count( $value ) >= self::MIN_OPTIONS && count( $value ) <= self::MAX_OPTIONS;
	}

	public function to_json_schema(): array {
		$schema = parent::to_json_schema();

		$schema['properties']['value']['minItems'] = self::MIN_OPTIONS;
		$schema['properties']['value']['maxItems'] = self::MAX_OPTIONS;

		return $schema;
	}
}
