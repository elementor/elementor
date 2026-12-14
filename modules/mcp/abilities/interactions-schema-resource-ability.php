<?php

namespace Elementor\Modules\Mcp\Abilities;

use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Presets;
use Elementor\Modules\Interactions\Props\Code_Effect_Prop_Type;
use Elementor\Modules\Interactions\Props\Interaction_Item_Prop_Type;
use Elementor\Modules\Interactions\Validators\Event_Value;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Context_Helper;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Interactions_Schema_Resource_Ability extends Abstract_Ability {
	const URI = 'elementor://interactions/schema';

	protected function get_ability_id(): string {
		return 'elementor/interactions-schema-resource';
	}

	protected function get_definition(): Ability_Definition {
		return new Ability_Definition(
			__( 'Interactions Schema', 'elementor' ),
			__( 'Native interaction item schema: shape, allowed enums, and defaults for build-composition.', 'elementor' ),
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type'        => 'resource',
					'uri'         => self::URI,
					'public'      => true,
					'mimeType'    => 'application/json',
					'description' => __( 'Interaction item shape, enums, and defaults for build-composition.', 'elementor' ),
				],
			],
			fn() => current_user_can( 'edit_posts' )
		);
	}

	public function execute( $input = [] ) {
		$schema = Widget_Context_Helper::to_plain_llm_schema( Interaction_Item_Prop_Type::make() );

		if ( ! Interactions_Module::is_code_interactions_active() ) {
			$schema = $this->without_code_effect( $schema );
		}

		return wp_json_encode( $schema );
	}

	private function without_code_effect( array $schema ): array {
		unset( $schema['properties']['animation']['properties'][ Code_Effect_Prop_Type::ANIMATION_KEY ] );
		unset( $schema['properties']['animation']['properties'][ Event_Value::FIRES_EVENT_KEY ] );
		unset( $schema['properties']['animation']['properties'][ Event_Value::EVENT_KEY ] );

		$effects = $schema['properties']['animation']['properties']['effect']['enum'] ?? null;

		if ( is_array( $effects ) ) {
			$schema['properties']['animation']['properties']['effect']['enum'] = array_values( array_diff( $effects, [ Presets::CODE_EFFECT ] ) );
		}

		return $schema;
	}
}
