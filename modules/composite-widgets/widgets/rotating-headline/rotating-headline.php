<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline;

use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Size_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Switch_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A headline whose highlighted word keeps changing in place, between an optional text before and after it.
 * The handler runs the change and reads it to screen readers as one heading with every word.
 */
class Rotating_Headline implements Has_Frontend_Handlers {
	const ID = 'elementor/core/rotating-headline';
	const KEYWORDS = [ 'rotating', 'changing', 'typing', 'animated', 'headline', 'heading', 'hero', 'tagline', 'words', 'text' ];
	const SCRIPT_HANDLE = 'elementor-rotating-headline-handler';

	const MIN_WORDS = 1;
	const MAX_WORDS = 8;

	const ANIMATION_SLIDE_UP = 'slide_up';
	const ANIMATION_SLIDE_DOWN = 'slide_down';
	const ANIMATION_FADE = 'fade';
	const ANIMATION_BLUR = 'blur';
	const ANIMATION_FLIP = 'flip';
	const ANIMATION_TYPE = 'type';

	const DEFAULT_INTERVAL_SECONDS = 2.5;
	const DEFAULT_SPEED_SECONDS = 0.5;

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Rotating headline', 'elementor' ) )
			->description( __( 'A headline with one highlighted word that keeps changing in place, like "We design [websites / brands / shops] that people remember". Use it for hero headlines and taglines that list services, audiences or benefits ("rotating text", "changing word", "typing headline"); not for text that scrolls past or reveals as the visitor scrolls. It animates by itself with no setup, and screen readers hear it as one H2 with all the words, so don\'t use it as the page\'s H1. Keep the words short and of similar length. The words are a list of up to eight; the animation, time per word, change speed, loop, typing cursor and pause on hover are widget settings.', 'elementor' ) )
			->icon( 'eicon-animated-headline' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() );

		self::add_settings( $definition );
		Rotating_Headline_Styles::add_to( $definition );

		return $definition;
	}

	public static function register_frontend_handlers(): void {
		$min_suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		wp_register_script(
			self::SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . "js/rotating-headline-handler{$min_suffix}.js",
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
			->children( [
				self::text( 'before', __( 'Before', 'elementor' ), __( 'Before', 'elementor' ) ),
				Element_Builder::make( 'e-div-block' )
					->part( 'words' )
					->editor_settings( [ 'title' => __( 'Words', 'elementor' ) ] )
					->children( [
						/* translators: %d: The word's number in the list. */
						self::word( sprintf( __( 'Word %d', 'elementor' ), 1 ) ),
						/* translators: %d: The word's number in the list. */
						self::word( sprintf( __( 'Word %d', 'elementor' ), 2 ) ),
						/* translators: %d: The word's number in the list. */
						self::word( sprintf( __( 'Word %d', 'elementor' ), 3 ) ),
					] )
					->build(),
				self::text( 'after', __( 'After', 'elementor' ), __( 'After', 'elementor' ) ),
			] )
			->build();
	}

	/**
	 * The word's layer title names it in the "Rotating words" list.
	 */
	private static function word( string $text ): array {
		return self::text( 'word', $text, $text );
	}

	private static function text( string $part, string $title, string $text ): array {
		return Widget_Builder::make( 'e-paragraph' )
			->part( $part )
			->editor_settings( [ 'title' => $title ] )
			->settings( [
				'paragraph' => Escaped_Html_Prop_Type::generate( $text ),
				'tag' => String_Prop_Type::generate( 'span' ),
			] )
			->build();
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					self::part_field( __( 'Before', 'elementor' ), 'before', true ),
					self::part_field( __( 'After', 'elementor' ), 'after', true ),
				],
			],
			[
				'repeater' => 'words',
				'label' => __( 'Rotating words', 'elementor' ),
				'item' => 'word',
				'container' => 'words',
				'item_label' => [
					'part' => 'word',
					'prop' => 'paragraph',
				],
				'item_fields' => [
					self::part_field( __( 'Word', 'elementor' ), 'word' ),
				],
				'prototype' => self::text( 'word', __( 'Word', 'elementor' ), __( 'New word', 'elementor' ) ),
				'min' => self::MIN_WORDS,
				'max' => self::MAX_WORDS,
			],
			[
				'section' => __( 'Motion', 'elementor' ),
				'fields' => [
					self::setting_field( __( 'Animation', 'elementor' ), 'animation' ),
					self::setting_field( __( 'Time per word', 'elementor' ), 'interval' ),
					self::setting_field( __( 'Change speed', 'elementor' ), 'speed' ),
					self::setting_field( __( 'Loop', 'elementor' ), 'loop' ),
					self::setting_field( __( 'Typing cursor', 'elementor' ), 'cursor' ),
					self::setting_field( __( 'Pause on hover', 'elementor' ), 'pause_on_hover' ),
				],
			],
		];
	}

	private static function part_field( string $label, string $part, bool $removable = false ): array {
		$field = [
			'label' => $label,
			'target' => [
				'part' => $part,
				'prop' => 'paragraph',
			],
		];

		if ( $removable ) {
			$field['removable'] = true;
		}

		return $field;
	}

	private static function setting_field( string $label, string $setting ): array {
		return [
			'label' => $label,
			'target' => [ 'setting' => $setting ],
		];
	}

	private static function add_settings( Widget_Definition $definition ): void {
		$animation_labels = [
			self::ANIMATION_SLIDE_UP => __( 'Slide up', 'elementor' ),
			self::ANIMATION_SLIDE_DOWN => __( 'Slide down', 'elementor' ),
			self::ANIMATION_FADE => __( 'Fade', 'elementor' ),
			self::ANIMATION_BLUR => __( 'Blur', 'elementor' ),
			self::ANIMATION_FLIP => __( 'Flip', 'elementor' ),
			self::ANIMATION_TYPE => __( 'Type', 'elementor' ),
		];

		$definition
			->setting(
				'animation',
				String_Prop_Type::make()->enum( array_keys( $animation_labels ) )->default( self::ANIMATION_SLIDE_UP ),
				self::select( 'animation', __( 'Animation', 'elementor' ), $animation_labels )
			)
			->setting(
				'interval',
				self::seconds( self::DEFAULT_INTERVAL_SECONDS ),
				self::seconds_control( 'interval', __( 'Time per word', 'elementor' ) )
			)
			->setting(
				'speed',
				self::seconds( self::DEFAULT_SPEED_SECONDS ),
				self::seconds_control( 'speed', __( 'Change speed', 'elementor' ) )
			)
			->setting(
				'loop',
				Boolean_Prop_Type::make()->default( true ),
				Switch_Control::bind_to( 'loop' )->set_label( __( 'Loop', 'elementor' ) )
			)
			->setting(
				'cursor',
				Boolean_Prop_Type::make()->default( true ),
				Switch_Control::bind_to( 'cursor' )->set_label( __( 'Typing cursor', 'elementor' ) )
			)
			->setting(
				'pause_on_hover',
				Boolean_Prop_Type::make()->default( true ),
				Switch_Control::bind_to( 'pause_on_hover' )->set_label( __( 'Pause on hover', 'elementor' ) )
			);
	}

	private static function seconds( float $default_seconds ): Size_Prop_Type {
		return Size_Prop_Type::make()
			->units( Size_Constants::time() )
			->default_unit( Size_Constants::UNIT_SECOND )
			->default( [
				'size' => $default_seconds,
				'unit' => Size_Constants::UNIT_SECOND,
			] );
	}

	private static function seconds_control( string $setting, string $label ): Size_Control {
		return Size_Control::bind_to( $setting )
			->set_label( $label )
			->set_variant( 'time' )
			->set_units( Size_Constants::time() )
			->set_default_unit( Size_Constants::UNIT_SECOND )
			->set_disable_custom( true );
	}

	private static function select( string $setting, string $label, array $labels_by_value ): Select_Control {
		$options = [];

		foreach ( $labels_by_value as $value => $option_label ) {
			$options[] = [
				'value' => $value,
				'label' => $option_label,
			];
		}

		return Select_Control::bind_to( $setting )->set_label( $label )->set_options( $options );
	}
}
