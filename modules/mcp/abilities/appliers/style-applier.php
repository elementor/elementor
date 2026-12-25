<?php

namespace Elementor\Modules\Mcp\Abilities\Appliers;

use Elementor\Modules\AtomicWidgets\CssConverter\Css_Converter;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\Kit_Settings_Host;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Custom_Css_Fallback;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Map_Fallback_Css;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Map_Style_Clearer;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Settings_Patch;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Widget_Map_Registry;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\V3_Inactive_Condition_Warnings;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\V3_Overridden_Setting_Warnings;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\V3_Style_Mapper_Factory;
use Elementor\Modules\Mcp\Abilities\Utils\Css_Variants_Builder;
use Elementor\Modules\Mcp\Abilities\Utils\Style_Variants_Merger;
use Elementor\Modules\Mcp\Abilities\Utils\Warnings_Bag;
use Elementor\Modules\Variables\Services\Variables_Service;
use Elementor\Modules\Variables\Utils\Variable_Type_Keys;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Style_Applier {

	const LOCAL_STYLE_ID_PREFIX = 'e-';
	const DESKTOP_BREAKPOINT = 'desktop';
	const LOCAL_STYLE_LABEL = 'local';
	const LOCAL_STYLE_TYPE = 'class';
	const MENU_ITEM_STATE_ALIAS_PATTERN = '/&:(?:current-ancestor|current|expanded)\b/i';

	const UNSUPPORTED_CSS_CODE = Css_Variants_Builder::UNSUPPORTED_CSS_CODE;
	const UNKNOWN_VARIABLE_CODE = Css_Variants_Builder::UNKNOWN_VARIABLE_CODE;
	const BORDER_STYLE_NONE = 'none';
	const SITE_WIDE_STYLE_CODE = 'site_wide_style';
	const SITE_WIDE_STYLE_FORBIDDEN_CODE = 'site_wide_style_forbidden';

	private Css_Converter $css_converter;
	private array $active_breakpoints;
	private ?Variables_Service $variables_service;

	public function __construct( Css_Converter $css_converter, array $active_breakpoints = [], ?Variables_Service $variables_service = null ) {
		$this->css_converter      = $css_converter;
		$this->active_breakpoints = $active_breakpoints;
		$this->variables_service  = $variables_service;
	}

	/**
	 * @param array<string, array&> $config_id_index Index of subtree refs.
	 * @param array<string, string> $styles          Per-config-id CSS strings.
	 * @param string                $style_apply_mode `patch` or `replace`.
	 * @return array{error: null, warnings: Warnings_Bag, variable_connections: array<string, array<string, string>>}
	 */
	public function apply( array $config_id_index, array $styles, string $style_apply_mode = 'patch' ): array {
		$warnings = Warnings_Bag::make();

		if ( empty( $styles ) ) {
			return [
				'error'               => null,
				'warnings'            => $warnings,
				'variable_connections' => [],
			];
		}

		$variants_builder      = new Css_Variants_Builder( $this->css_converter, $this->get_active_breakpoints(), $this->variables_service );
		$variable_connections  = [];

		foreach ( $styles as $config_id => $css_string ) {
			if ( ! is_string( $css_string ) ) {
				$warnings->add(
					'css_parse_failed',
					sprintf( 'style must be a CSS string, got %s.', gettype( $css_string ) ),
					(string) $config_id
				);
				continue;
			}

			if ( ! isset( $config_id_index[ $config_id ] ) ) {
				continue;
			}

			$node = &$config_id_index[ $config_id ];

			if ( V3_Node_Bridge::is_v3_node( $node ) ) {
				$this->apply_v3_style( $node, $css_string, (string) $config_id, $warnings, $style_apply_mode );
				unset( $node );
				continue;
			}

			if ( self::has_menu_item_state_alias( $css_string ) && ! self::is_menu_item( $node ) ) {
				$warnings->add(
					'menu_item_state_not_supported',
					__( 'The &:current, &:current-ancestor and &:expanded states only apply to a Menu item (e-menu-item), so those states were left out.', 'elementor' ),
					(string) $config_id
				);
				$css_string = self::without_menu_item_state_rules( $css_string );
			}

			$is_empty_css = '' === trim( $css_string );

			if ( $is_empty_css ) {
				if ( 'replace' === $style_apply_mode ) {
					$existing_style_id = $this->find_existing_local_style_id( $node );
					if ( $existing_style_id ) {
						$node['styles'][ $existing_style_id ]['variants'] = [];
					}
				}
				unset( $node );
				continue;
			}

			$built = $variants_builder->build( $css_string, (string) $config_id, $warnings );

			if ( null !== $built['error'] ) {
				$warnings->add( 'css_parse_failed', $built['error'], (string) $config_id );
				unset( $node );
				continue;
			}

			$new_variants           = $built['variants'];
			$affected_bps           = $built['affected_breakpoints'];
			$removal_bps            = $built['removal_breakpoints'];
			$existing_style_id      = $this->find_existing_local_style_id( $node );
			$existing_variants      = $node['styles'][ $existing_style_id ]['variants'] ?? [];
			$existing_after_removal = array_values(
				array_filter( $existing_variants, fn( $v ) => ! in_array( $v['meta']['breakpoint'] ?? null, $removal_bps, true ) )
			);

			$merged_variants = Style_Variants_Merger::apply_mode(
				$existing_after_removal,
				$new_variants,
				$style_apply_mode,
				$affected_bps
			);

			$variable_connections[ $config_id ] = $this->collect_variable_connections( $new_variants );

			$this->write_variants_to_node( $node, $merged_variants, $existing_style_id );
			unset( $node );
		}

		return [
			'error'               => null,
			'warnings'            => $warnings,
			'variable_connections' => $variable_connections,
		];
	}

	private function apply_v3_style( array &$node, string $css_string, string $config_id, Warnings_Bag $warnings, string $style_apply_mode = 'patch' ): void {
		$widget_type = (string) ( $node['widgetType'] ?? $node['elType'] ?? '' );
		$map = V3_Widget_Map_Registry::instance()->get_map( $widget_type );

		if ( null === $map ) {
			return;
		}

		$host = $map->get_settings_host();
		$settings = $host->read( $node );
		$hosted_node = array_merge( $node, [ 'settings' => $settings ] );

		$this->apply_v3_style_to_node( $hosted_node, $css_string, $config_id, $warnings, $style_apply_mode );

		$updated_settings = $hosted_node['settings'];
		$site_settings = $host->site_settings( $settings );
		$changes_site_settings = $host->site_settings( $updated_settings ) !== $site_settings;

		if ( $changes_site_settings && ! Kit_Settings_Host::can_write() ) {
			$warnings->add( self::SITE_WIDE_STYLE_FORBIDDEN_CODE, __( 'This style is stored in Site Settings, which you do not have permission to edit, so it was not saved.', 'elementor' ), $config_id );
			$updated_settings = $host->with_site_settings( $updated_settings, $site_settings );
			$changes_site_settings = false;
		}

		if ( $updated_settings === $settings ) {
			return;
		}

		$host->write( $node, $updated_settings );

		if ( $changes_site_settings ) {
			$warnings->add( self::SITE_WIDE_STYLE_CODE, __( 'This style is stored in Site Settings and applies to the whole site, not only this element. It goes live when the page is saved, even if the page itself stays a draft.', 'elementor' ), $config_id );
		}
	}

	private function apply_v3_style_to_node( array &$node, string $css_string, string $config_id, Warnings_Bag $warnings, string $style_apply_mode ): void {
		$widget_type = (string) ( $node['widgetType'] ?? $node['elType'] ?? '' );
		$map = V3_Widget_Map_Registry::instance()->get_map( $widget_type );

		if ( null === $map ) {
			return;
		}

		$css_string = V3_Custom_Css_Fallback::without_statements( $css_string, V3_Map_Style_Clearer::user_css_rules( $node['settings'] ?? [], $map ) );
		$is_empty_css = '' === trim( $css_string );
		$result = null;

		if ( ! $is_empty_css ) {
			$mapper = V3_Style_Mapper_Factory::create( $this->css_converter, $this->get_active_breakpoints() );
			$result = $mapper->apply( $css_string, $widget_type );
		}

		if ( null !== ( $result['error'] ?? null ) ) {
			$warnings->add( 'css_parse_failed', $result['error'], $config_id );
			return;
		}

		if ( 'replace' === $style_apply_mode ) {
			$patch = is_array( $result ) ? ( $result['settings_patch'] ?? [] ) : [];
			( new V3_Map_Style_Clearer() )->clear( $node, $map->for_replace( $patch ), $widget_type );
		}

		if ( $is_empty_css ) {
			return;
		}

		foreach ( $result['warnings'] as $warning ) {
			$warnings->add( 'v3_css_skipped', $warning, $config_id );
		}

		$controls = V3_Widget_Map_Registry::instance()->get_registered_controls( $widget_type );
		V3_Overridden_Setting_Warnings::report( $warnings, $config_id, $node['settings'] ?? [], $result['required_settings'] ?? [], $controls );

		$settings_patch = self::with_border_style_defaults( $result['settings_patch'] ?? [], $result['border_style_defaults'] ?? [], $node['settings'] ?? [] );
		$settings_patch = self::with_list_requirements( $settings_patch, $result['list_requirements'] ?? [], $node['settings'] ?? [] );

		if ( ! empty( $settings_patch ) ) {
			$node['settings'] = V3_Settings_Patch::merge( $node['settings'] ?? [], $settings_patch );
		}

		V3_Inactive_Condition_Warnings::report( $warnings, $config_id, $widget_type, array_keys( $settings_patch ), $node['settings'] ?? [] );
		( new V3_Map_Fallback_Css() )->apply( $node, $result, $widget_type, $config_id, $warnings );
	}

	/**
	 * @param array<string, mixed>  $settings_patch
	 * @param array<string, string> $border_style_defaults
	 * @param array<string, mixed>  $saved_settings
	 * @return array<string, mixed>
	 */
	private static function with_border_style_defaults( array $settings_patch, array $border_style_defaults, array $saved_settings ): array {
		$unset_defaults = array_filter(
			$border_style_defaults,
			fn( string $setting ) => ! self::has_border_style( $settings_patch[ $setting ] ?? null ) && ! self::has_border_style( $saved_settings[ $setting ] ?? null ),
			ARRAY_FILTER_USE_KEY
		);

		return array_merge( $unset_defaults, $settings_patch );
	}

	/**
	 * A requirement on a multi-select control adds its value to the saved list instead of replacing it.
	 *
	 * @param array<string, mixed>    $settings_patch
	 * @param array<string, string[]> $list_requirements Setting => values the list must contain.
	 * @param array<string, mixed>    $saved_settings
	 * @return array<string, mixed>
	 */
	private static function with_list_requirements( array $settings_patch, array $list_requirements, array $saved_settings ): array {
		foreach ( $list_requirements as $setting => $values ) {
			$saved = is_array( $saved_settings[ $setting ] ?? null ) ? $saved_settings[ $setting ] : [];
			$missing = array_values( array_diff( $values, $saved ) );

			if ( ! empty( $missing ) ) {
				$settings_patch[ $setting ] = array_merge( $saved, $missing );
			}
		}

		return $settings_patch;
	}

	private static function has_border_style( $value ): bool {
		return is_string( $value ) && '' !== $value && self::BORDER_STYLE_NONE !== $value;
	}

	private static function has_menu_item_state_alias( string $css_string ): bool {
		return 1 === preg_match( self::MENU_ITEM_STATE_ALIAS_PATTERN, $css_string );
	}

	/**
	 * Drops every rule whose selector list holds a menu-item state alias, including rules nested in at-rules.
	 */
	private static function without_menu_item_state_rules( string $css_string ): string {
		$kept    = '';
		$prelude = '';
		$length  = strlen( $css_string );

		for ( $index = 0; $index < $length; $index++ ) {
			$char = $css_string[ $index ];

			if ( ';' === $char ) {
				$kept   .= $prelude . ';';
				$prelude = '';

				continue;
			}

			if ( '{' !== $char ) {
				$prelude .= $char;

				continue;
			}

			$close = self::matching_brace_offset( $css_string, $index );
			$body  = self::without_menu_item_state_rules( (string) substr( $css_string, $index + 1, $close - $index - 1 ) );

			if ( ! self::has_menu_item_state_alias( $prelude ) ) {
				$kept .= $prelude . '{' . $body . '}';
			}

			$prelude = '';
			$index   = $close;
		}

		return trim( $kept . $prelude );
	}

	private static function matching_brace_offset( string $css_string, int $open ): int {
		$depth  = 0;
		$length = strlen( $css_string );

		for ( $index = $open; $index < $length; $index++ ) {
			if ( '{' === $css_string[ $index ] ) {
				$depth++;
			} elseif ( '}' === $css_string[ $index ] && 0 === --$depth ) {
				return $index;
			}
		}

		return $length;
	}

	private static function is_menu_item( array $node ): bool {
		return in_array( $node['widgetType'] ?? $node['elType'] ?? null, [ 'e-menu-item' ], true );
	}

	private function get_active_breakpoints(): array {
		if ( ! empty( $this->active_breakpoints ) ) {
			return $this->active_breakpoints;
		}
		return array_keys( Plugin::$instance->breakpoints->get_active_breakpoints() );
	}

	private function write_variants_to_node( array &$node, array $merged_variants, ?string $existing_style_id ): void {
		if ( $existing_style_id ) {
			$node['styles'][ $existing_style_id ]['variants'] = $merged_variants;
			return;
		}

		if ( empty( $merged_variants ) ) {
			return;
		}

		$style_id              = $this->generate_local_style_id();
		$node['styles']        = $node['styles'] ?? [];
		$node['styles'][ $style_id ] = [
			'id'       => $style_id,
			'label'    => self::LOCAL_STYLE_LABEL,
			'type'     => self::LOCAL_STYLE_TYPE,
			'variants' => $merged_variants,
		];
		$node['settings'] = $this->add_style_to_classes( $node['settings'] ?? [], $style_id );
	}

	private function find_existing_local_style_id( array $node ): ?string {
		foreach ( $node['styles'] ?? [] as $style_id => $_style ) {
			if ( str_starts_with( (string) $style_id, self::LOCAL_STYLE_ID_PREFIX ) ) {
				return $style_id;
			}
		}
		return null;
	}

	private function add_style_to_classes( array $settings, string $style_id ): array {
		$existing = $settings['classes']['value'] ?? [];
		if ( ! is_array( $existing ) ) {
			$existing = [];
		}
		if ( ! in_array( $style_id, $existing, true ) ) {
			$existing[] = $style_id;
		}

		$settings['classes'] = [
			'$$type' => 'classes',
			'value'  => array_values( $existing ),
		];

		return $settings;
	}

	private function generate_local_style_id(): string {
		return self::LOCAL_STYLE_ID_PREFIX . strtolower( \Elementor\Utils::generate_random_string() ) . '-' . dechex( wp_rand( 0x1000, 0xffff ) );
	}

	/**
	 * @param array[] $variants
	 * @return array<int, array{variable_id: string, var_type: string, control_path: string}>
	 */
	private function collect_variable_connections( array $variants ): array {
		$connections = [];

		foreach ( $variants as $variant ) {
			foreach ( $variant['props'] ?? [] as $prop_key => $prop_value ) {
				if ( ! is_array( $prop_value ) ) {
					continue;
				}

				$type = $prop_value['$$type'] ?? '';

				if ( ! Variable_Type_Keys::is_variable_type( $type ) ) {
					continue;
				}

				$connections[] = [
					'variable_id'  => (string) ( $prop_value['value'] ?? '' ),
					'var_type'     => $this->resolve_var_type_label( $type ),
					'control_path' => (string) $prop_key,
				];
			}
		}

		return $connections;
	}

	private function resolve_var_type_label( string $type ): string {
		$labels = [
			'global-color-variable'       => 'color',
			'global-font-variable'        => 'font',
			'global-size-variable'        => 'size',
			'global-custom-size-variable' => 'size',
		];

		return $labels[ $type ] ?? $type;
	}
}
