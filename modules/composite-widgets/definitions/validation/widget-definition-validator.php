<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Definition_Validator {
	private Shape_Rules $shape_rules;
	private Template_Rules $template_rules;
	private Fields_Rules $fields_rules;
	private Style_Preset_Rules $style_preset_rules;
	private Settings_Rules $settings_rules;

	public static function make( ?Native_Widgets $native_widgets = null ): self {
		$variable_references = new Variable_References();
		$style_props_rules = new Style_Props_Rules();

		return new self(
			new Shape_Rules(),
			new Template_Rules( $variable_references ),
			new Fields_Rules(),
			new Style_Preset_Rules( $variable_references, $style_props_rules, new Widget_Style_Rules( $style_props_rules ) ),
			new Settings_Rules( $native_widgets ?? Native_Widgets::make() )
		);
	}

	public function __construct(
		Shape_Rules $shape_rules,
		Template_Rules $template_rules,
		Fields_Rules $fields_rules,
		Style_Preset_Rules $style_preset_rules,
		Settings_Rules $settings_rules
	) {
		$this->shape_rules = $shape_rules;
		$this->template_rules = $template_rules;
		$this->fields_rules = $fields_rules;
		$this->style_preset_rules = $style_preset_rules;
		$this->settings_rules = $settings_rules;
	}

	public function validate( array $definition ): Parse_Result {
		$result = Parse_Result::make()->wrap( $definition );
		$errors = $result->errors();

		$this->shape_rules->validate( $definition, $errors );

		if ( ! $errors->is_empty() ) {
			return $result;
		}

		$parts = $this->template_rules->validate( $definition, $errors );
		$setting_keys = $this->settings_rules->validate( $definition, $errors );

		$this->fields_rules->validate( $definition, $parts, $errors, $setting_keys );
		$this->style_preset_rules->validate( $definition, $parts, $errors );

		return $result;
	}
}
