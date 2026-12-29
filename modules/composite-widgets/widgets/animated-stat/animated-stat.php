<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Animated_Stat;

use Elementor\Element_Base;
use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Size_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Instance\Template_Parts;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * One big number that counts up or down when it scrolls into view, with an optional prefix and suffix and a caption.
 * The server prints the final number, formatted with the separator, and the number row's reading direction, so the
 * page is right before the handler runs, without it, and for search engines; the handler only counts.
 */
class Animated_Stat implements Has_Frontend_Handlers {
	const ID = 'elementor/core/animated-stat';
	const KEYWORDS = [ 'stat', 'stats', 'statistics', 'counter', 'count up', 'count down', 'number', 'metric', 'kpi', 'milestone' ];
	const SCRIPT_HANDLE = 'elementor-animated-stat-handler';

	const DEFAULT_DURATION_SECONDS = 2;

	// After the handler settings reach the root.
	const RENDER_FILTER_PRIORITY = 20;

	const DEFAULT_END = 12500;

	// The parts whose text decides the row's direction; the number part shows only digits.
	const TEXT_PARTS = [ 'prefix', 'suffix' ];

	// The parts whose HTML is held while they render, see `hold_part()`.
	const HELD_PARTS = [ 'row', 'number' ];

	/**
	 * Element id => what its render adds. A copy's root adds its row and number before they render, and each one takes
	 * its own entry out when it's printed.
	 *
	 * @var array<string, array{part: string, is_rtl: bool, text: string, buffer_level?: int}>
	 */
	private static array $pending = [];

	/**
	 * The whitespace between the row's parts. Each part's template ends in a line break, and between inline parts it
	 * shows as a space: `12,500 +`. A space typed in a part's text is inside its tag, so it stays. Only the space before
	 * a part goes, found by the `data-e-part` the handler reads too.
	 */
	const SPACE_BETWEEN_PARTS = '/(<\/[a-z0-9]+>)\s+(?=<[a-z0-9]+\s[^>]*\bdata-e-part=)/i';

	// An empty element: its opening tag, the whitespace its template leaves inside, and its closing tag.
	const EMPTY_ELEMENT = '/^(\s*<([a-z0-9]+)\b[^>]*>)\s*(<\/\2>\s*)$/i';

	// Fired from the root, so interactions on any of its parts can listen.
	const EVENT_COUNT_START = 'count-start';
	const EVENT_COUNT_END = 'count-end';

	// A `dir` already in the row's attributes, so the row doesn't print two.
	const DIR_ATTRIBUTE = '/(^|\s)dir\s*=\s*("[^"]*"|\'[^\']*\'|\S+)/i';

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Animated stat', 'elementor' ) )
			->description( __( 'One big number that counts up or down when it scrolls into view, with a caption and an optional prefix or suffix such as $, % or +. Use it for stats, results, milestones and key figures ("12,500+ happy customers"); each widget is one number, so place several in a row for a stats section. Not for a countdown to a date, live data, charts or progress bars. The count runs from the start number setting to the end number setting, so it can count down too; both are plain numbers (12500, 4.95, -1200), shown with the decimal places they were typed with and the thousands separator setting. Text around the number, like $ or +, goes in the prefix and suffix. With no setup it counts once over 2 seconds, easing in and out; the duration and a delay are widget settings. Screen readers and search engines get the final number, and nothing moves for visitors who ask for reduced motion. The count fires count-start and count-end events, so interactions can add to it; with the start number equal to the end number it doesn\'t count, and an interaction can animate the number instead.', 'elementor' ) )
			->icon( 'eicon-counter' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() )
			->interactions( self::interactions() )
			->event( self::EVENT_COUNT_START, 'root', __( 'Count starts', 'elementor' ) )
			->event( self::EVENT_COUNT_END, 'root', __( 'Count ends', 'elementor' ) )
			->empty_state( 'caption', 'paragraph' );

		self::add_settings( $definition );
		Animated_Stat_Styles::add_to( $definition );

		return $definition;
	}

	public static function register_frontend_handlers(): void {
		$min_suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		wp_register_script(
			self::SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . "js/animated-stat-handler{$min_suffix}.js",
			[ Frontend_Assets_Loader::FRONTEND_HANDLERS_HANDLE ],
			ELEMENTOR_VERSION,
			true
		);

		if ( ! has_filter( 'elementor/atomic-widgets/render/settings', [ self::class, 'add_render_settings' ] ) ) {
			add_filter( 'elementor/atomic-widgets/render/settings', [ self::class, 'add_render_settings' ], self::RENDER_FILTER_PRIORITY, 2 );
			add_action( 'elementor/frontend/before_render', [ self::class, 'hold_part' ] );
			add_action( 'elementor/frontend/after_render', [ self::class, 'print_part' ] );
		}
	}

	public static function get_script_depends(): array {
		return [ self::SCRIPT_HANDLE ];
	}

	/**
	 * A copy's root renders before its parts: it notes what the row and the number print, and they print it when they
	 * render. The number part prints the end number with its separator; the row reads right to left when a Hebrew or
	 * Arabic word is in the prefix or suffix, and left to right otherwise, so `98%` and `$1.2M` keep their order on a
	 * right-to-left page.
	 *
	 * @param mixed $settings An element's render settings.
	 * @param mixed $element
	 * @return mixed
	 */
	public static function add_render_settings( $settings, $element ) {
		if ( ! is_array( $settings ) || ! $element instanceof Element_Base ) {
			return $settings;
		}

		$pending = self::$pending[ $element->get_id() ] ?? null;

		if ( $pending ) {
			return self::apply( $settings, $pending );
		}

		$handler_settings = $settings['handler_settings'] ?? null;

		if ( is_array( $handler_settings ) && self::ID === ( $handler_settings['handler'] ?? null ) ) {
			self::note_copy( $element, is_array( $handler_settings['values'] ?? null ) ? $handler_settings['values'] : [] );
		}

		return $settings;
	}

	/**
	 * The row's and the number's HTML is held until it ends. The number part is an empty container, and gets the number
	 * inside; the row's parts are inline text, and the row prints without the whitespace between them. A copy's root
	 * notes both before they render.
	 *
	 * @param mixed $element
	 */
	public static function hold_part( $element ): void {
		if ( ! $element instanceof Element_Base ) {
			return;
		}

		if ( ! isset( self::$pending[ $element->get_id() ] ) ) {
			return;
		}

		ob_start();
		self::$pending[ $element->get_id() ]['buffer_level'] = ob_get_level();
	}

	/**
	 * @param mixed $element
	 */
	public static function print_part( $element ): void {
		if ( ! $element instanceof Element_Base || ! isset( self::$pending[ $element->get_id() ]['buffer_level'] ) ) {
			return;
		}

		$held = self::$pending[ $element->get_id() ];

		unset( self::$pending[ $element->get_id() ] );

		// Something in the part's render opened or closed a buffer of its own: its output is left as it is.
		if ( ob_get_level() !== $held['buffer_level'] ) {
			return;
		}

		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- The part's own render, already escaped, and the number escaped below.
		echo self::print_held( $held, (string) ob_get_clean() );
	}

	private static function print_held( array $held, string $html ): string {
		if ( 'row' === $held['part'] ) {
			return preg_replace( self::SPACE_BETWEEN_PARTS, '$1', $html );
		}

		return preg_replace_callback(
			self::EMPTY_ELEMENT,
			fn ( array $matches ) => $matches[1] . esc_html( $held['text'] ) . $matches[3],
			$html,
			1
		);
	}

	private static function note_copy( Element_Base $root, array $values ): void {
		$data = $root->get_data();
		$ids = [];
		$text = '';

		Template_Parts::walk( $data, function ( array &$part_element, string $part ) use ( &$ids, &$text ) {
			if ( ! is_string( $part_element['id'] ?? null ) ) {
				return;
			}

			$ids[ $part ] = $part_element['id'];

			if ( in_array( $part, self::TEXT_PARTS, true ) ) {
				$text .= self::get_raw_text( $part_element );
			}
		} );

		$is_rtl = Animated_Stat_Number::is_right_to_left( $text );
		$start = Animated_Stat_Number::to_number( $values['start'] ?? null );
		$end = Animated_Stat_Number::to_number( $values['end'] ?? null, self::DEFAULT_END );
		$number_text = Animated_Stat_Number::format(
			$end,
			Animated_Stat_Number::places_for( $start, $end ),
			Animated_Stat_Number::separator_for( $values['separator'] ?? null ),
			$is_rtl
		);
		foreach ( self::HELD_PARTS as $part ) {
			if ( ! isset( $ids[ $part ] ) ) {
				continue;
			}

			self::$pending[ $ids[ $part ] ] = [
				'part' => $part,
				'is_rtl' => $is_rtl,
				'text' => $number_text,
			];
		}
	}

	/**
	 * The text as stored; a dynamic value is only known once it renders, so it doesn't count.
	 */
	private static function get_raw_text( array $part_element ): string {
		$value = $part_element['settings']['paragraph']['value'] ?? null;

		return is_string( $value ) ? $value : '';
	}

	private static function apply( array $settings, array $pending ): array {
		if ( 'row' === $pending['part'] ) {
			$attributes = is_string( $settings['attributes'] ?? null ) ? preg_replace( self::DIR_ATTRIBUTE, '', $settings['attributes'] ) : '';
			$settings['attributes'] = trim( $attributes . ' dir="' . ( $pending['is_rtl'] ? 'rtl' : 'ltr' ) . '"' );
		}

		return $settings;
	}

	private static function template(): array {
		return Element_Builder::make( 'e-div-block' )
			->part( 'root' )
			->children( [
				Element_Builder::make( 'e-div-block' )
					->part( 'row' )
					->editor_settings( [ 'title' => __( 'Number row', 'elementor' ) ] )
					->children( [
						self::text( 'prefix', __( 'Prefix', 'elementor' ), '$', 'span' )->removed()->build(),
						// Its content is the end number setting: the server and the handler write it inside.
						// TODO: a `span` once containers take inline tags (ED-27130); `display: inline` until then.
						Element_Builder::make( 'e-div-block' )
							->part( 'number' )
							->editor_settings( [ 'title' => __( 'Number', 'elementor' ) ] )
							->build(),
						self::text( 'suffix', __( 'Suffix', 'elementor' ), '+', 'span' )->build(),
					] )
					->build(),
				self::text( 'caption', __( 'Caption', 'elementor' ), __( 'Happy customers', 'elementor' ), 'p' )->build(),
			] )
			->build();
	}

	/**
	 * Returns the builder, so a part can start removed.
	 */
	private static function text( string $part, string $title, string $text, string $tag ): Widget_Builder {
		return Widget_Builder::make( 'e-paragraph' )
			->part( $part )
			->editor_settings( [ 'title' => $title ] )
			->settings( [
				'paragraph' => Escaped_Html_Prop_Type::generate( $text ),
				'tag' => String_Prop_Type::generate( $tag ),
			] );
	}

	private static function interactions(): array {
		return [
			'sections' => [
				[
					'section' => __( 'Content', 'elementor' ),
					'fields' => [
						[
							'label' => __( 'Number row', 'elementor' ),
							'target' => [ 'part' => 'row' ],
						],
						[
							'label' => __( 'Number', 'elementor' ),
							'target' => [ 'part' => 'number' ],
						],
						[
							'label' => __( 'Caption', 'elementor' ),
							'target' => [ 'part' => 'caption' ],
						],
					],
				],
			],
		];
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					self::setting_field( __( 'Start number', 'elementor' ), 'start' ),
					self::setting_field( __( 'End number', 'elementor' ), 'end' ),
					self::part_field( __( 'Prefix', 'elementor' ), 'prefix', true ),
					self::part_field( __( 'Suffix', 'elementor' ), 'suffix', true ),
					self::part_field( __( 'Caption', 'elementor' ), 'caption', true ),
					self::setting_field( __( 'Thousands separator', 'elementor' ), 'separator' ),
				],
			],
			[
				'section' => __( 'Motion', 'elementor' ),
				'fields' => [
					self::setting_field( __( 'Duration', 'elementor' ), 'duration' ),
					self::setting_field( __( 'Delay', 'elementor' ), 'delay' ),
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
		$separator_labels = [
			'comma' => __( 'Comma', 'elementor' ),
			'period' => __( 'Period', 'elementor' ),
			'space' => __( 'Space', 'elementor' ),
			'apostrophe' => __( 'Apostrophe', 'elementor' ),
			'none' => __( 'None', 'elementor' ),
		];

		$definition
			->setting(
				'start',
				Number_Prop_Type::make()->float()->default( 0 ),
				Number_Control::bind_to( 'start' )->set_label( __( 'Start number', 'elementor' ) )
			)
			->setting(
				'end',
				Number_Prop_Type::make()->float()->default( self::DEFAULT_END ),
				Number_Control::bind_to( 'end' )->set_label( __( 'End number', 'elementor' ) )
			)
			->setting(
				'separator',
				String_Prop_Type::make()->enum( array_keys( $separator_labels ) )->default( Animated_Stat_Number::DEFAULT_SEPARATOR ),
				self::select( 'separator', __( 'Thousands separator', 'elementor' ), $separator_labels )
			)
			->setting(
				'duration',
				self::seconds( self::DEFAULT_DURATION_SECONDS ),
				self::seconds_control( 'duration', __( 'Duration', 'elementor' ) )
			)
			->setting(
				'delay',
				self::seconds( 0 ),
				self::seconds_control( 'delay', __( 'Delay', 'elementor' ) )
			);
	}

	/**
	 * @param int|float $default_seconds
	 */
	private static function seconds( $default_seconds ): Size_Prop_Type {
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
