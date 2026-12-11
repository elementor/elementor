<?php

namespace Elementor\Modules\CompositeWidgets\Mcp\Preview;

use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;
use Elementor\Modules\Mcp\Abilities\Abstract_Ability;
use Elementor\Modules\Mcp\Abilities\Ability_Definition;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Shows a composite widget to the person in the chat, as an MCP App card, and gives the model its meaning:
 * the schema.org record its semantics produce and its preset choices. The heavy HTML and CSS stay out of
 * the model's context: the card fetches them with the app-only `Render_Widget_Preview_Ability`.
 */
class Preview_Widget_Ability extends Abstract_Ability {
	const ID = 'elementor/preview-composite-widget';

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
			__( 'Preview Composite Widget', 'elementor' ),
			__( 'Shows a composite widget to the user as a live, interactive card in the chat (MCP Apps), rendered with the site\'s own styles, and returns what the widget means to agents: its schema.org record (the same JSON-LD the published page carries) and its preset choices. Pass widget_id to preview a new copy (optionally with presets and items, as in build-composition), or post_id and element_id to preview a copy already on a page. Read-only: nothing is saved. Use it after creating or placing a widget so the user can see it, and to check what data agents will read from it.', 'elementor' ),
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
							'visibility' => [ 'model', 'app' ],
						],
					],
				],
			],
			fn () => current_user_can( 'edit_posts' ),
			self::get_input_schema()
		);
	}

	public static function get_input_schema(): array {
		return [
			'type' => 'object',
			'properties' => [
				'widget_id' => [
					'type' => 'string',
					'description' => 'Composite widget id from the elementor://composite-widgets resource, to preview a new copy.',
				],
				'presets' => [
					'type' => 'object',
					'description' => 'Optional, with widget_id: preset id => option id.',
				],
				'items' => [
					'type' => 'object',
					'description' => 'Optional, with widget_id: repeater id => how many items the copy starts with.',
				],
				'post_id' => [
					'type' => 'integer',
					'description' => 'With element_id: the page a saved copy is on.',
				],
				'element_id' => [
					'type' => 'string',
					'description' => 'With post_id: the element id of the copy\'s root (see elementor/get-page-structure).',
				],
			],
		];
	}

	public function execute( $input = [] ) {
		$resolved = self::resolve( $input, $this->registry ?? Module::get_active_registry(), $this->renderer );

		if ( is_wp_error( $resolved ) ) {
			return $resolved;
		}

		$definition = $resolved['definition'];

		return [
			'widget' => [
				'id' => $definition['id'],
				'title' => $definition['title'],
				'version' => $definition['version'],
			],
			'semantics' => $this->renderer->get_semantic_record( $resolved['instance'], $definition ),
			'presets' => self::describe_presets( $definition, $resolved['instance'] ),
			'render' => [
				'tool' => Render_Widget_Preview_Ability::WIRE_NAME,
				'arguments' => array_filter( $input, fn ( $value ) => null !== $value ),
			],
		];
	}

	/**
	 * Shared with the render ability, so the card and the model always describe the same copy.
	 *
	 * @return array{definition: array, instance: array, post_id: int|null}|\WP_Error
	 */
	public static function resolve( array $input, ?Widgets_Definitions_Registry $registry, Widget_Preview_Renderer $renderer ) {
		if ( null === $registry ) {
			return new \WP_Error( 'composite_widgets_inactive', __( 'Composite widgets are not active on this site.', 'elementor' ) );
		}

		$post_id = isset( $input['post_id'] ) ? (int) $input['post_id'] : null;
		$element_id = isset( $input['element_id'] ) ? (string) $input['element_id'] : null;

		if ( $post_id && $element_id ) {
			if ( ! current_user_can( 'edit_post', $post_id ) ) {
				return new \WP_Error( 'forbidden', __( 'You can\'t preview this page.', 'elementor' ) );
			}

			$instance = $renderer->find_instance( $post_id, $element_id );
			$definition = $instance ? $registry->get( (string) ( $instance[ Widget_Markers::WIDGET_KEY ]['id'] ?? '' ) ) : null;

			if ( ! $instance || ! $definition ) {
				return new \WP_Error( 'widget_instance_not_found', __( 'No composite widget copy with this element id on this page.', 'elementor' ) );
			}

			return [
				'definition' => $definition,
				'instance' => $instance,
				'post_id' => $post_id,
			];
		}

		$definition = isset( $input['widget_id'] ) ? $registry->get( (string) $input['widget_id'] ) : null;

		if ( ! $definition ) {
			return new \WP_Error( 'widget_not_found', __( 'Pass a widget_id from elementor://composite-widgets, or post_id and element_id of a copy on a page.', 'elementor' ) );
		}

		$presets = is_array( $input['presets'] ?? null ) ? $input['presets'] : [];
		$items = is_array( $input['items'] ?? null ) ? array_map( 'intval', $input['items'] ) : [];

		return [
			'definition' => $definition,
			'instance' => $renderer->create_instance( $definition, $presets, $items ),
			'post_id' => null,
		];
	}

	/**
	 * @return array<int, array{id: string, label: string, active: string, options: array}>
	 */
	public static function describe_presets( array $definition, array $instance ): array {
		$active = Preset_Values::get_active( $definition, $instance[ Widget_Markers::WIDGET_KEY ] ?? [] );

		return array_map(
			fn ( array $preset ) => [
				'id' => $preset['id'],
				'label' => $preset['label'] ?? $preset['id'],
				'active' => $active[ $preset['id'] ] ?? $preset['default'],
				'options' => array_map(
					fn ( array $option ) => [
						'id' => $option['id'],
						'label' => $option['label'] ?? $option['id'],
					],
					$preset['options']
				),
			],
			Preset_Values::get_presets( $definition )
		);
	}
}
