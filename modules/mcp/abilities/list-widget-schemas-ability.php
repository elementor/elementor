<?php

namespace Elementor\Modules\Mcp\Abilities;

use Elementor\Modules\Mcp\Abilities\Utils\Prompt_Loader;
use Elementor\Modules\Mcp\Abilities\Utils\Widget_Context_Helper;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class List_Widget_Schemas_Ability extends Abstract_Ability {

	const CATALOG_REPLACEMENTS = [
		'image-carousel' => 'e-carousel',
	];

	protected function get_ability_id(): string {
		return 'elementor/list-widget-schemas';
	}

	protected function get_definition(): Ability_Definition {
		return new Ability_Definition(
			__( 'List Elementor Widget Schemas', 'elementor' ),
			Prompt_Loader::load( 'list-widget-schemas' ),
			'elementor',
			[ 'type' => 'object' ],
			[
				'annotations' => [
					'readonly' => true,
					'idempotent' => true,
					'destructive' => false,
				],
				'mutates_page' => false,
			],
			function () {
				return current_user_can( 'edit_posts' );
			},
			[
				'type' => 'object',
				'properties' => [
					'summary' => [
						'type' => 'boolean',
						'default' => true,
						'description' => 'Defaults to true: returns an array of { type, description } for discovery. Set false only to get the full schema map, which is very large; prefer elementor/get-widget-schemas with widget_type instead.',
					],
				],
			]
		);
	}

	public function execute( $input = [] ) {
		$input = is_array( $input ) ? $input : [];
		$summary = ! array_key_exists( 'summary', $input ) || ! empty( $input['summary'] );

		$widgets = array_filter(
			Widget_Context_Helper::get_llm_eligible_widgets(),
			static function ( $config, $type ) {
				if ( Widget_Context_Helper::VERSION_V4 === Widget_Context_Helper::get_widget_version( $config ) ) {
					return true;
				}

				return Widget_Context_Helper::is_v3_supported( (string) $type );
			},
			ARRAY_FILTER_USE_BOTH
		);

		$widgets = $this->without_replaced_widgets( $widgets );

		if ( $summary ) {
			return $this->build_summaries( $widgets );
		}

		return $this->build_schemas( $widgets );
	}

	private function without_replaced_widgets( array $widgets ): array {
		return array_filter(
			$widgets,
			static fn( $type ) => ! isset( $widgets[ self::CATALOG_REPLACEMENTS[ $type ] ?? '' ] ),
			ARRAY_FILTER_USE_KEY
		);
	}

	private function build_summaries( array $widgets ): array {
		$summaries = [];

		foreach ( $widgets as $widget_type => $config ) {
			$full_summary = Widget_Context_Helper::build_widget_summary( $widget_type, $config );
			$summaries[] = [
				'type' => $full_summary['type'],
				'description' => $full_summary['description'] ?? null,
			];
		}

		return [ 'widgets' => $summaries ];
	}

	private function build_schemas( array $widgets ): array {
		$parents_index = Widget_Context_Helper::build_parents_index( $widgets );

		$schemas = [];

		foreach ( $widgets as $widget_type => $config ) {
			$schema = Widget_Context_Helper::build_widget_schema( $widget_type, $config, $parents_index );

			if ( null === $schema ) {
				continue;
			}

			$schemas[ $widget_type ] = $schema;
		}

		return $schemas;
	}
}
