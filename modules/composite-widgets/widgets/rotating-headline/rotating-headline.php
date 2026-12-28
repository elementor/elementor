<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Size_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Switch_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A headline whose highlighted word keeps changing in place, between an optional text before and after it.
 * The server marks the word it starts on, so one shows without the handler; the handler moves on from there and runs
 * the clock. How a word comes and goes is a style preset. The root is printed as
 * a heading of the chosen level, so screen readers read every word in it, with or without the handler.
 */
class Rotating_Headline implements Has_Frontend_Handlers {
	const ID = 'elementor/core/rotating-headline';
	const KEYWORDS = [ 'rotating', 'changing', 'typing', 'animated', 'headline', 'heading', 'hero', 'tagline', 'words', 'text' ];
	const SCRIPT_HANDLE = 'elementor-rotating-headline-handler';

	const MIN_WORDS = 1;
	const MAX_WORDS = 8;

	const DEFAULT_START_WORD = 1;
	const DEFAULT_INTERVAL_SECONDS = 2.5;
	const DEFAULT_SPEED_SECONDS = 0.5;

	const NO_HEADING = 'none';
	const DEFAULT_LEVEL = 'h2';
	const HEADING_LEVELS = [
		'h1' => 1,
		'h2' => 2,
		'h3' => 3,
		'h4' => 4,
		'h5' => 5,
		'h6' => 6,
	];

	// After the handler settings reach the root.
	const HEADING_FILTER_PRIORITY = 20;

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Rotating headline', 'elementor' ) )
			->description( __( 'A headline with one highlighted word that keeps changing in place, like "We design [websites / brands / shops] that people remember". Use it for hero headlines and taglines that list services, audiences or benefits ("rotating text", "changing word", "typing headline"); not for text that scrolls past or reveals as the visitor scrolls. It animates by itself with no setup, and screen readers hear it as one heading with all the words, an H2 unless the heading level setting says otherwise. Keep the words short and of similar length. The words are a list of up to eight; the heading level, start word, time per word, change speed, loop, typing cursor and pause on hover are widget settings, and the animation is a style preset.', 'elementor' ) )
			->icon( 'eicon-animated-headline' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() );

		self::add_settings( $definition );
		$definition->initial_state( 'word', Style_States::CURRENT, 'start_word' );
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

		if ( ! has_filter( 'elementor/atomic-widgets/render/settings', [ self::class, 'add_heading_role' ] ) ) {
			add_filter( 'elementor/atomic-widgets/render/settings', [ self::class, 'add_heading_role' ], self::HEADING_FILTER_PRIORITY, 2 );
		}
	}

	/**
	 * Prints the root as a heading of the chosen level. A flexbox can't be an `h1`-`h6`, so it's a role, printed by the
	 * server so it's there without the handler. A role the site set itself in the root's attributes wins.
	 *
	 * @param mixed $settings The root's render settings.
	 * @return mixed
	 */
	public static function add_heading_role( $settings ) {
		$handler_settings = is_array( $settings ) ? ( $settings['handler_settings'] ?? null ) : null;

		if ( self::ID !== ( $handler_settings['handler'] ?? null ) ) {
			return $settings;
		}

		$level = self::HEADING_LEVELS[ $handler_settings['values']['level'] ?? self::DEFAULT_LEVEL ] ?? null;
		$attributes = is_string( $settings['attributes'] ?? null ) ? $settings['attributes'] : '';

		if ( ! $level || preg_match( '/(^|\s)role\s*=/i', $attributes ) ) {
			return $settings;
		}

		$settings['attributes'] = trim( $attributes . sprintf( ' role="heading" aria-level="%d"', $level ) );

		return $settings;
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
					self::setting_field( __( 'Heading level', 'elementor' ), 'level' ),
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
					self::setting_field( __( 'Start with word', 'elementor' ), 'start_word' ),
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
		$level_labels = [
			'h1' => 'H1',
			'h2' => 'H2',
			'h3' => 'H3',
			'h4' => 'H4',
			'h5' => 'H5',
			'h6' => 'H6',
			self::NO_HEADING => __( 'Not a heading', 'elementor' ),
		];

		$definition
			->setting(
				'level',
				String_Prop_Type::make()->enum( array_keys( $level_labels ) )->default( self::DEFAULT_LEVEL ),
				self::select( 'level', __( 'Heading level', 'elementor' ), $level_labels )
			)
			->setting(
				'start_word',
				Number_Prop_Type::make()->default( self::DEFAULT_START_WORD ),
				Number_Control::bind_to( 'start_word' )
					->set_label( __( 'Start with word', 'elementor' ) )
					->set_min( self::MIN_WORDS )
					->set_max( self::MAX_WORDS )
					->set_step( 1 )
					->set_should_force_int( true )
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
