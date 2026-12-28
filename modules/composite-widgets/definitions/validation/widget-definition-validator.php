<?php

namespace Elementor\Modules\CompositeWidgets\Definitions\Validation;

use Elementor\Core\Utils\Api\Parse_Result;
use Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions;
use Elementor\Modules\CompositeWidgets\Native_Widgets;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Definition_Validator {
	private Shape_Rules $shape_rules;
	private Template_Rules $template_rules;
	private Fields_Rules $fields_rules;
	private Style_Preset_Rules $style_preset_rules;
	private Interactions_Rules $interactions_rules;
	private Settings_Rules $settings_rules;
	private Initial_States_Rules $initial_states_rules;
	private Empty_States_Rules $empty_states_rules;
	private Events_Rules $events_rules;
	private Template_Interactions $template_interactions;

	public static function make( ?Native_Widgets $native_widgets = null ): self {
		$native_widgets ??= Native_Widgets::make();
		$variable_references = new Variable_References();
		$style_props_rules = new Style_Props_Rules();

		return new self(
			new Shape_Rules(),
			new Template_Rules( $variable_references, new Template_Interactions_Rules() ),
			new Fields_Rules(),
			new Style_Preset_Rules( $variable_references, $style_props_rules, new Widget_Style_Rules( $style_props_rules ) ),
			new Interactions_Rules(),
			new Settings_Rules( $native_widgets ),
			new Initial_States_Rules(),
			new Empty_States_Rules(),
			new Events_Rules( $native_widgets ),
			Template_Interactions::make()
		);
	}

	public function __construct(
		Shape_Rules $shape_rules,
		Template_Rules $template_rules,
		Fields_Rules $fields_rules,
		Style_Preset_Rules $style_preset_rules,
		Interactions_Rules $interactions_rules,
		Settings_Rules $settings_rules,
		Initial_States_Rules $initial_states_rules,
		Empty_States_Rules $empty_states_rules,
		Events_Rules $events_rules,
		Template_Interactions $template_interactions
	) {
		$this->shape_rules = $shape_rules;
		$this->template_rules = $template_rules;
		$this->fields_rules = $fields_rules;
		$this->style_preset_rules = $style_preset_rules;
		$this->interactions_rules = $interactions_rules;
		$this->settings_rules = $settings_rules;
		$this->initial_states_rules = $initial_states_rules;
		$this->empty_states_rules = $empty_states_rules;
		$this->events_rules = $events_rules;
		$this->template_interactions = $template_interactions;
	}

	/**
	 * The result holds the definition with its template interactions resolved to the stored shape.
	 */
	public function validate( array $definition ): Parse_Result {
		$result = Parse_Result::make()->wrap( $definition );
		$errors = $result->errors();

		$this->shape_rules->validate( $definition, $errors );

		if ( ! $errors->is_empty() ) {
			return $result;
		}

		$definition = $this->template_interactions->resolve( $definition, $errors );
		$result->wrap( $definition );

		$parts = $this->template_rules->validate( $definition, $errors );
		$setting_keys = $this->settings_rules->validate( $definition, $errors );

		$this->initial_states_rules->validate( $definition, $setting_keys, $errors );
		$this->empty_states_rules->validate( $definition, $parts, $errors );
		$this->events_rules->validate( $definition, array_keys( $parts ), $errors );
		$this->fields_rules->validate( $definition, $parts, $errors, $setting_keys );
		$this->style_preset_rules->validate( $definition, $parts, $errors );
		$this->interactions_rules->validate( $definition, $parts, $errors );

		return $result;
	}
}
