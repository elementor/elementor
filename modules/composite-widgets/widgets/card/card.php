<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Card;

use Elementor\Modules\AtomicWidgets\Controls\Types\Select_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Size_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Loader\Frontend_Assets_Loader;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Size_Constants;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;
use Elementor\Modules\Interactions\Presets;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * An image, label, title, text and button where the whole card follows the title's link. The two slots take
 * anything else (a price, a list, a second button).
 */
class Card implements Has_Frontend_Handlers {
	const ID = 'elementor/card';
	const KEYWORDS = [ 'card', 'box', 'image', 'teaser', 'blog', 'product', 'service', 'feature', 'team', 'link' ];
	const SCRIPT_HANDLE = 'elementor-card-handler';

	const DEFAULT_LINK = '#';
	const DEFAULT_SPEED_SECONDS = 0.4;

	const HOVER_NONE = 'none';
	const HOVER_LIFT = 'lift';
	const HOVER_ZOOM = 'zoom';
	const HOVER_TILT = 'tilt';
	const HOVER_REVEAL = 'reveal';

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Card', 'elementor' ) )
			->description( __( 'A card with an image, small label, title, text and button, where the whole card is one link. Use it for services, features, blog posts, products, team members or any teaser; each widget is one card, so place several side by side for a row or grid, and they keep the same height. Not for cards that slide, stack or move as the visitor scrolls. A price, rating, list or second button goes in its two slots. With no setup the image zooms on hover and the card slides in when it scrolls into view. Hover effect and speed are widget settings; the slide is an interaction on the root, which can be changed or removed.', 'elementor' ) )
			->icon( 'eicon-image-box' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() );

		self::add_settings( $definition );
		Card_Styles::add_to( $definition );

		return $definition;
	}

	public static function register_frontend_handlers(): void {
		$min_suffix = ( Utils::is_script_debug() || Utils::is_elementor_tests() ) ? '' : '.min';

		wp_register_script(
			self::SCRIPT_HANDLE,
			ELEMENTOR_ASSETS_URL . "js/card-handler{$min_suffix}.js",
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
			->interactions( [ self::entrance() ] )
			->children( [
				self::container( 'e-div-block', 'media', __( 'Media', 'elementor' ) )
					->children( [
						self::widget( 'e-image', 'image', __( 'Image', 'elementor' ) ),
						self::shade(),
					] )
					->build(),
				self::container( 'e-flexbox', 'body', __( 'Body', 'elementor' ) )
					->children( [
						self::widget( 'e-paragraph', 'label', __( 'Label', 'elementor' ), [
							'paragraph' => Escaped_Html_Prop_Type::generate( __( 'New', 'elementor' ) ),
						] ),
						self::widget( 'e-heading', 'title', __( 'Title', 'elementor' ), [
							'tag' => String_Prop_Type::generate( 'h3' ),
							'title' => Escaped_Html_Prop_Type::generate( __( 'Add a short title here', 'elementor' ) ),
							'link' => Link_Prop_Type::generate( [
								'destination' => Url_Prop_Type::generate( self::DEFAULT_LINK ),
							] ),
						] ),
						self::widget( 'e-paragraph', 'text', __( 'Text', 'elementor' ), [
							'paragraph' => Escaped_Html_Prop_Type::generate( __( 'Use this space to say what this is about and why it is worth a click.', 'elementor' ) ),
						] ),
						self::container( 'e-flexbox', 'extra', __( 'Extra content', 'elementor' ) )->slot()->build(),
						self::container( 'e-flexbox', 'actions', __( 'Actions', 'elementor' ) )
							->children( [
								self::widget( 'e-button', 'button', __( 'Button', 'elementor' ), [
									'text' => Escaped_Html_Prop_Type::generate( __( 'Learn more', 'elementor' ) ),
									// The title carries the card's link, so the button is only a visual cue.
									'tag' => String_Prop_Type::generate( 'span' ),
								] ),
								self::container( 'e-flexbox', 'extra_actions', __( 'Extra actions', 'elementor' ) )->slot()->build(),
							] )
							->build(),
					] )
					->build(),
			] )
			->build();
	}

	/**
	 * Darkens the image under the cover layout's text. It covers the whole card, whatever the padding, size or background
	 * of `body`. A decorative layer has no "add element" placeholder in the editor.
	 */
	private static function shade(): array {
		return Element_Builder::make( 'e-div-block' )
			->part( 'shade' )
			->editor_settings( [
				'title' => __( 'Shade', 'elementor' ),
				'decorative' => true,
			] )
			->build();
	}

	/**
	 * The card slides up into place the first time it scrolls into view.
	 */
	private static function entrance(): array {
		return [
			'trigger' => 'scrollIn',
			'animation' => [
				'effect' => 'slide',
				'type' => Presets::DEFAULT_TYPE,
				'direction' => 'bottom',
				'timing_config' => [
					'duration' => [
						'size' => Presets::DEFAULT_DURATION,
						'unit' => Size_Constants::UNIT_MILLI_SECOND,
					],
					'delay' => [
						'size' => Presets::DEFAULT_DELAY,
						'unit' => Size_Constants::UNIT_MILLI_SECOND,
					],
				],
				'config' => [ 'easing' => Presets::DEFAULT_EASING ],
			],
		];
	}

	private static function container( string $type, string $part, string $title ): Element_Builder {
		return Element_Builder::make( $type )->part( $part )->editor_settings( [ 'title' => $title ] );
	}

	private static function widget( string $type, string $part, string $title, array $settings = [] ): array {
		return Widget_Builder::make( $type )
			->part( $part )
			->editor_settings( [ 'title' => $title ] )
			->settings( $settings )
			->build();
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					self::part_field( __( 'Image', 'elementor' ), 'image', 'image', [ 'part' => 'media' ] ),
					self::part_field( __( 'Label', 'elementor' ), 'label', 'paragraph', true ),
					self::part_field( __( 'Title', 'elementor' ), 'title', 'title' ),
					self::part_field( __( 'Text', 'elementor' ), 'text', 'paragraph', true ),
					self::part_field( __( 'Button', 'elementor' ), 'button', 'text', true ),
				],
			],
			[
				'section' => __( 'Card link', 'elementor' ),
				'fields' => [
					self::part_field( __( 'Link', 'elementor' ), 'title', 'link' ),
				],
			],
			[
				'section' => __( 'Motion', 'elementor' ),
				'fields' => [
					self::setting_field( __( 'Hover effect', 'elementor' ), 'hover' ),
					self::setting_field( __( 'Speed', 'elementor' ), 'speed' ),
				],
			],
		];
	}

	/**
	 * `$removable` is the part the field's show/hide button removes (`[ 'part' => … ]`), or `true` for the field's own part.
	 */
	private static function part_field( string $label, string $part, string $prop, $removable = false ): array {
		$field = [
			'label' => $label,
			'target' => [
				'part' => $part,
				'prop' => $prop,
			],
		];

		if ( $removable ) {
			$field['removable'] = $removable;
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
		$hover_labels = [
			self::HOVER_NONE => __( 'None', 'elementor' ),
			self::HOVER_LIFT => __( 'Lift', 'elementor' ),
			self::HOVER_ZOOM => __( 'Zoom image', 'elementor' ),
			self::HOVER_TILT => __( 'Tilt', 'elementor' ),
			self::HOVER_REVEAL => __( 'Reveal text (cover layout)', 'elementor' ),
		];

		$definition
			->setting(
				'hover',
				String_Prop_Type::make()->enum( array_keys( $hover_labels ) )->default( self::HOVER_ZOOM ),
				self::select( 'hover', __( 'Hover effect', 'elementor' ), $hover_labels )
			)
			->setting(
				'speed',
				Size_Prop_Type::make()
					->units( Size_Constants::time() )
					->default_unit( Size_Constants::UNIT_SECOND )
					->default( [
						'size' => self::DEFAULT_SPEED_SECONDS,
						'unit' => Size_Constants::UNIT_SECOND,
					] ),
				Size_Control::bind_to( 'speed' )
					->set_label( __( 'Speed', 'elementor' ) )
					->set_variant( 'time' )
					->set_units( Size_Constants::time() )
					->set_default_unit( Size_Constants::UNIT_SECOND )
					->set_disable_custom( true )
			);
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
