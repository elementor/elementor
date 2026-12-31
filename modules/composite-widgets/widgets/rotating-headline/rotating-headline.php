<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Rotating_Headline;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Switch_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Utils\Field_Utils;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A headline whose highlighted word keeps changing in place, between an optional text before and after it.
 * The server marks the word it starts on, so one shows without the handler; the handler moves on from there and runs
 * the clock. How a word comes and goes is a style preset. The root is a real heading, an `h2` unless its HTML tag says
 * otherwise, so everything inside it is a `span` and screen readers read every word in it.
 */
class Rotating_Headline implements Has_Frontend_Handlers {
	use Field_Utils;

	const ID = 'elementor/core/rotating-headline';
	const KEYWORDS = [ 'rotating', 'changing', 'typing', 'animated', 'headline', 'heading', 'hero', 'tagline', 'words', 'text' ];
	const NEW_UNTIL_VERSION = '4.5';
	const SCRIPT_HANDLE = 'elementor-rotating-headline-handler';

	const MIN_WORDS = 1;
	const MAX_WORDS = 8;

	const DEFAULT_START_WORD = 1;
	const DEFAULT_INTERVAL_SECONDS = 2.5;
	const DEFAULT_SPEED_SECONDS = 0.5;

	const DEFAULT_TAG = 'h2';
	const INLINE_TAG = 'span';

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Rotating headline', 'elementor' ) )
			->description( __( 'A headline with one highlighted word that keeps changing in place, like "We design [websites / brands / shops] that people remember". Use it for hero headlines and taglines that list services, audiences or benefits ("rotating text", "changing word", "typing headline"); not for text that scrolls past or reveals as the visitor scrolls. It animates by itself with no setup, and screen readers hear it as one heading with all the words, an H2 unless the HTML tag of its root says otherwise: set that tag to another h1-h6 to change the level, or to div when it is not a heading, and keep the parts inside it as span. Keep the words short and of similar length. The words are a list of up to eight; the start word, time per word, change speed, loop, typing cursor and pause on hover are widget settings, and the animation is a style preset.', 'elementor' ) )
			->icon( 'eicon-atomic-rotating-headline' )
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
	}

	public static function get_script_depends(): array {
		return [ self::SCRIPT_HANDLE ];
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [ 'tag' => String_Prop_Type::generate( self::DEFAULT_TAG ) ] )
			->children( [
				self::text( 'before', __( 'Before', 'elementor' ), __( 'Before', 'elementor' ) ),
				Element_Builder::make( 'e-div-block' )
					->part( 'words' )
					->settings( [ 'tag' => String_Prop_Type::generate( self::INLINE_TAG ) ] )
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
				'tag' => String_Prop_Type::generate( self::INLINE_TAG ),
			] )
			->build();
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					self::part_field( __( 'Before', 'elementor' ), 'before', 'paragraph', true ),
					self::part_field( __( 'After', 'elementor' ), 'after', 'paragraph', true ),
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
					self::part_field( __( 'Word', 'elementor' ), 'word', 'paragraph' ),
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

	private static function add_settings( Widget_Definition $definition ): void {
		$definition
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
}
