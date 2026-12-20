<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

use Elementor\Core\Breakpoints\Manager as Breakpoints_Manager;
use Elementor\Modules\AtomicWidgets\Styles\Style_Props_To_Css;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Llm_Guidance_Builder {

	const DEFAULT_STYLES_INSTRUCTION = 'These are the default styles applied to the widget. Override only when necessary.';
	private const BASE_STYLE_KEY = 'base';

	public static function build( array $config, string $widget_type, array $parents_index ): array {
		$guidance = [
			'can_have_children' => ! empty( $config['meta']['is_container'] ),
		];

		$default_styles = self::collect_default_styles( $config, $widget_type );

		if ( Atomic_Container_Presentation::applies_to( $config ) ) {
			$default_styles = array_merge( Atomic_Container_Presentation::SHELL_STYLES, $default_styles );
		}

		$instructions = array_filter( [
			! empty( $default_styles ) ? self::DEFAULT_STYLES_INSTRUCTION : null,
		] );

		if ( $instructions ) {
			$guidance['instructions'] = implode( ' ', $instructions );
		}

		if ( ! empty( $default_styles ) ) {
			$guidance['default_styles'] = $default_styles;
		}

		$nesting = self::build_nesting( $config, $widget_type, $parents_index );

		if ( ! empty( $nesting ) ) {
			$guidance['nesting'] = $nesting;
		}

		$required_children = self::get_required_default_child_types( $config );

		if ( ! empty( $required_children ) ) {
			$guidance['required_direct_children'] = $required_children;
		}

		return $guidance;
	}

	private static function collect_default_styles( array $config, string $widget_type ): array {
		$base_styles = $config['base_styles'] ?? [];

		if ( empty( $base_styles ) ) {
			return [];
		}

		$root_style_id = $config['base_styles_dictionary'][ self::BASE_STYLE_KEY ] ?? ( $widget_type . '-' . self::BASE_STYLE_KEY );
		$root_style = $base_styles[ $root_style_id ] ?? null;

		if ( ! is_array( $root_style ) ) {
			return [];
		}

		$default_styles = [];

		foreach ( $root_style['variants'] ?? [] as $variant ) {
			if ( ! self::is_default_variant( $variant ) ) {
				continue;
			}

			$default_styles = array_merge( $default_styles, $variant['props'] ?? [] );
		}

		return Style_Props_To_Css::to_map( $default_styles );
	}

	private static function is_default_variant( array $variant ): bool {
		$state = $variant['meta']['state'] ?? null;

		if ( null !== $state && '' !== $state ) {
			return false;
		}

		$breakpoint = $variant['meta']['breakpoint'] ?? null;

		return null === $breakpoint || Breakpoints_Manager::BREAKPOINT_KEY_DESKTOP === $breakpoint;
	}

	private static function build_nesting( array $config, string $widget_type, array $parents_index ): array {
		$allowed_child_types = $config['allowed_child_types'] ?? [];
		$emit_allowed_parents = empty( $config['show_in_panel'] );
		$allowed_parents = $emit_allowed_parents ? ( $parents_index[ $widget_type ] ?? [] ) : [];

		return array_filter(
			[
				'allowed_child_types' => empty( $allowed_child_types ) ? null : $allowed_child_types,
				'allowed_parents' => empty( $allowed_parents ) ? null : $allowed_parents,
			],
			fn( $value ) => null !== $value
		);
	}

	private static function get_required_default_child_types( array $config ): array {
		$default_children = $config['default_children'] ?? null;

		if ( ! is_array( $default_children ) ) {
			return [];
		}

		return Default_Children_Utils::get_required_child_types( $default_children );
	}
}
