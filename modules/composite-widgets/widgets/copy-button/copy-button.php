<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Copy_Button;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Background_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Dimensions_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Font_Family_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Modules\Interactions\Presets;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Sandbox widget for widget settings (ED-26748), not approved by product: a button that copies a text and
 * shows a confirmation for a while.
 */
class Copy_Button implements Has_Frontend_Handlers {
	const ID = 'elementor/copy-button';
	const SCRIPT_HANDLE = 'elementor-copy-button-handler';
	const DESKTOP = 'desktop';
	const INHERIT = 'inherit';
	const DEFAULT_FEEDBACK_SECONDS = 2;
	const BORDER_PX = 1;
	const RADIUS_PX = 6;
	const PADDING_BLOCK_EM = 0.5;
	const PADDING_INLINE_EM = 1;
	const PRESS_PULSE_OPTION_INDEX = 0;
	const PRESS_PULSE_CODE = '( { element, fx } ) => fx.animate( element, { scale: [ 1, 0.92, 1 ] }, { duration: 0.3 } )';

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( __( 'Copy button', 'elementor' ) )
			->description( __( 'Button that copies a text to the clipboard.', 'elementor' ) )
			->icon( 'eicon-copy' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() )
			->setting(
				'text',
				String_Prop_Type::make(),
				Text_Control::bind_to( 'text' )->set_label( __( 'Text to copy', 'elementor' ) )
			)
			->setting(
				'copied_label',
				String_Prop_Type::make()->default( __( 'Copied!', 'elementor' ) ),
				Text_Control::bind_to( 'copied_label' )->set_label( __( 'Copied label', 'elementor' ) )
			)
			->setting(
				'feedback_duration',
				Number_Prop_Type::make()->default( self::DEFAULT_FEEDBACK_SECONDS ),
				Number_Control::bind_to( 'feedback_duration' )->set_label( __( 'Feedback duration (s)', 'elementor' ) )
			)
			->default_style( 'root', self::root_default_style() )
			->default_style( 'label', self::style( [ 'color' => Color_Prop_Type::generate( self::INHERIT ) ] ) );
	}

	public static function register_frontend_handlers(): void {
		$min_suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		wp_register_script(
			self::SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . "js/copy-button-handler{$min_suffix}.js",
			[ Frontend_Assets_Loader::FRONTEND_HANDLERS_HANDLE ],
			ELEMENTOR_VERSION,
			true
		);
	}

	public static function get_script_depends(): array {
		return [ self::SCRIPT_HANDLE ];
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [ 'tag' => String_Prop_Type::generate( 'button' ) ] )
			->interactions( [ self::fade_in_on_load(), self::press_pulse_on_click() ] )
			->children( [
				Widget_Builder::make( 'e-paragraph' )
					->part( 'label' )
					->settings( [
						'paragraph' => Escaped_Html_Prop_Type::generate( __( 'Copy', 'elementor' ) ),
						'tag' => String_Prop_Type::generate( 'span' ),
					] )
					->build(),
			] )
			->build();
	}

	private static function fade_in_on_load(): array {
		return [
			'trigger' => 'load',
			'animation' => [
				'effect' => 'fade',
				'type' => 'in',
				'timing_config' => self::default_timing(),
			],
		];
	}

	/**
	 * Needs the code interactions experiment and Elementor Pro's runtime; without them the item is skipped.
	 */
	private static function press_pulse_on_click(): array {
		return [
			'trigger' => 'click',
			'animation' => [
				'effect' => 'code',
				'type' => 'in',
				'timing_config' => self::default_timing(),
				'code_effect' => [
					'selected' => self::PRESS_PULSE_OPTION_INDEX,
					'options' => [
						[
							'name' => __( 'Press pulse', 'elementor' ),
							'code' => self::PRESS_PULSE_CODE,
						],
					],
				],
			],
		];
	}

	private static function default_timing(): array {
		return [
			'duration' => [
				'size' => Presets::DEFAULT_DURATION,
				'unit' => Size_Constants::UNIT_MILLI_SECOND,
			],
			'delay' => [
				'size' => Presets::DEFAULT_DELAY,
				'unit' => Size_Constants::UNIT_MILLI_SECOND,
			],
		];
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					[
						'label' => __( 'Label', 'elementor' ),
						'target' => [
							'part' => 'label',
							'prop' => 'paragraph',
						],
					],
					[
						'label' => __( 'Text to copy', 'elementor' ),
						'target' => [ 'setting' => 'text' ],
					],
					[
						'label' => __( 'Copied label', 'elementor' ),
						'target' => [ 'setting' => 'copied_label' ],
					],
					[
						'label' => __( 'Feedback duration (s)', 'elementor' ),
						'target' => [ 'setting' => 'feedback_duration' ],
					],
				],
			],
		];
	}

	private static function root_default_style(): Style_Definition {
		return self::style( [
			'width' => Size_Prop_Type::generate( [
				'size' => 'fit-content',
				'unit' => 'custom',
			] ),
			'padding' => Dimensions_Prop_Type::generate( [
				'block-start' => self::em( self::PADDING_BLOCK_EM ),
				'inline-end' => self::em( self::PADDING_INLINE_EM ),
				'block-end' => self::em( self::PADDING_BLOCK_EM ),
				'inline-start' => self::em( self::PADDING_INLINE_EM ),
			] ),
			'background' => Background_Prop_Type::generate( [ 'color' => Color_Prop_Type::generate( 'transparent' ) ] ),
			'color' => Color_Prop_Type::generate( self::INHERIT ),
			'border-style' => String_Prop_Type::generate( 'solid' ),
			'border-width' => self::px( self::BORDER_PX ),
			'border-color' => Color_Prop_Type::generate( 'currentColor' ),
			'border-radius' => self::px( self::RADIUS_PX ),
			'font-family' => Font_Family_Prop_Type::generate( self::INHERIT ),
			'cursor' => String_Prop_Type::generate( 'pointer' ),
		] );
	}

	private static function style( array $props ): Style_Definition {
		return Style_Definition::make()->add_variant(
			Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( $props )
		);
	}

	/**
	 * @param int|float $size
	 */
	private static function px( $size ): array {
		return Size_Prop_Type::generate( [
			'size' => $size,
			'unit' => 'px',
		] );
	}

	/**
	 * @param int|float $size
	 */
	private static function em( $size ): array {
		return Size_Prop_Type::generate( [
			'size' => $size,
			'unit' => 'em',
		] );
	}
}
