<?php

namespace Elementor\Modules\CompositeWidgets\Mcp\Preview;

use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\Mcp\Abilities\Abstract_Ability;
use Elementor\Modules\Mcp\Abilities\Ability_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The HTML and CSS of a widget preview, for the MCP App card only (`visibility: ["app"]`): hosts that
 * support MCP Apps keep it out of the model's tool list, so the markup never enters the model's context.
 */
class Render_Widget_Preview_Ability extends Abstract_Ability {
	const ID = 'elementor/render-composite-widget-preview';

	/**
	 * The tool name on the wire: the MCP adapter turns `/` into `-`.
	 */
	const WIRE_NAME = 'elementor-render-composite-widget-preview';

	private ?Widgets_Definitions_Registry $registry;
	private Widget_Preview_Renderer $renderer;

	public function __construct( ?Widgets_Definitions_Registry $registry = null, ?Widget_Preview_Renderer $renderer = null ) {
		$this->registry = $registry;
		$this->renderer = $renderer ?? new Widget_Preview_Renderer();
	}

	protected function get_ability_id(): string {
		return self::ID;
	}

	protected function get_definition(): Ability_Definition {
		return new Ability_Definition(
			__( 'Render Composite Widget Preview', 'elementor' ),
			__( 'Internal to the composite widget preview card: returns the preview\'s HTML and CSS. Call elementor/preview-composite-widget instead.', 'elementor' ),
			'elementor',
			[ 'type' => 'object' ],
			[
				'annotations' => [
					'readonly' => true,
					'idempotent' => true,
					'destructive' => false,
				],
				'mutates_page' => false,
				'mcp' => [
					'_meta' => [
						'ui' => [
							'resourceUri' => Widget_Preview_App_Resource_Ability::URI,
							'visibility' => [ 'app' ],
						],
					],
				],
			],
			fn () => current_user_can( 'edit_posts' ),
			Preview_Widget_Ability::get_input_schema()
		);
	}

	public function is_exposed_via_proxy(): bool {
		return false;
	}

	public function execute( $input = [] ) {
		$resolved = Preview_Widget_Ability::resolve( $input, $this->registry ?? Module::get_active_registry(), $this->renderer );

		if ( is_wp_error( $resolved ) ) {
			return $resolved;
		}

		return array_merge(
			$this->renderer->render( $resolved['instance'], $resolved['post_id'] ),
			[
				'presets' => Preview_Widget_Ability::describe_presets( $resolved['definition'], $resolved['instance'] ),
				'semantics' => $this->renderer->get_semantic_record( $resolved['instance'], $resolved['definition'] ),
			]
		);
	}
}
