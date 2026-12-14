<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Pricing_Card;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Color_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Icon_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Boolean_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Size_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\AtomicWidgets\Styles\Style_Variant;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Preset_Option;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Quick_Edit;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Style_Section;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A plan card: badge, title, price, a repeatable feature list and a call-to-action button.
 */
class Pricing_Card {
	const ID = 'elementor/pricing-card';
	const KEYWORDS = [ 'pricing', 'price', 'plan', 'table', 'card', 'cta' ];
	const DESKTOP = 'desktop';
	const MOBILE = 'mobile';
	const FEATURE_ICON = 'fa-solid fa-check';
	const FEATURE_ICON_LIBRARY = 'fa-solid';
	const BORDER_COLOR = '#e0e0e0';
	const ROOT_GAP_PX = 16;
	const ROOT_PADDING_PX = 32;
	const ROOT_MOBILE_PADDING_PX = 20;
	const LIST_GAP_PX = 8;
	const BORDER_PX = 1;
	const RADIUS_PX = 12;
	const MIN_FEATURES = 1;
	const MAX_FEATURES = 10;

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( __( 'Pricing card', 'elementor' ) )
			->description( __( 'Pricing plan card with a plan name, price, feature list and a call-to-action button.', 'elementor' ) )
			->icon( 'eicon-price-table' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() )
			->default_style( 'root', self::root_default_style() )
			->default_style( 'features', self::style( [
				'flex-direction' => String_Prop_Type::generate( 'column' ),
				'gap' => self::px( self::LIST_GAP_PX ),
			] ) )
			->default_style( 'feature', self::style( [
				'flex-direction' => String_Prop_Type::generate( 'row' ),
				'align-items' => String_Prop_Type::generate( 'center' ),
				'gap' => self::px( self::LIST_GAP_PX ),
			] ) )
			->style_section(
				Style_Section::make( __( 'Card', 'elementor' ) )
					->preset( self::card_style_preset() )
			)
			->style_section(
				Style_Section::make( __( 'Quick edit', 'elementor' ) )
					->quick_edit(
						Quick_Edit::make( 'align-items' )
							->label( __( 'Align items', 'elementor' ) )
							->targets( [ 'root', 'features', 'feature' ] )
					)
			);
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->children( [
				self::paragraph( 'badge', __( 'Most popular', 'elementor' ) ),
				Widget_Builder::make( 'e-heading' )
					->part( 'title' )
					->settings( [ 'title' => Escaped_Html_Prop_Type::generate( __( 'Pro', 'elementor' ) ) ] )
					->build(),
				self::paragraph( 'price', __( '$29 / month', 'elementor' ) ),
				Element_Builder::make( 'e-flexbox' )
					->part( 'features' )
					->children( [
						self::feature( __( 'Unlimited sites', 'elementor' ) ),
						self::feature( __( 'Priority support', 'elementor' ) ),
					] )
					->build(),
				Widget_Builder::make( 'e-button' )
					->part( 'button' )
					->settings( [
						'text' => Escaped_Html_Prop_Type::generate( __( 'Get started', 'elementor' ) ),
						'link' => Link_Prop_Type::generate( [
							'destination' => Url_Prop_Type::generate( '#' ),
							'isTargetBlank' => Boolean_Prop_Type::generate( false ),
						] ),
					] )
					->build(),
			] )
			->build();
	}

	private static function feature( string $text ): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'feature' )
			->children( [
				Widget_Builder::make( 'e-svg' )
					->part( 'feature_icon' )
					->settings( [
						'svg' => Icon_Prop_Type::generate( [
							'value' => String_Prop_Type::generate( self::FEATURE_ICON ),
							'library' => String_Prop_Type::generate( self::FEATURE_ICON_LIBRARY ),
						] ),
					] )
					->build(),
				self::paragraph( 'feature_text', $text ),
			] )
			->build();
	}

	private static function paragraph( string $part, string $text ): array {
		return Widget_Builder::make( 'e-paragraph' )
			->part( $part )
			->settings( [ 'paragraph' => Escaped_Html_Prop_Type::generate( $text ) ] )
			->build();
	}

	private static function general(): array {
		return [
			[
				'section' => __( 'Content', 'elementor' ),
				'fields' => [
					self::field( __( 'Badge', 'elementor' ), 'badge', 'paragraph', true ),
					self::field( __( 'Title', 'elementor' ), 'title', 'title' ),
					self::field( __( 'Price', 'elementor' ), 'price', 'paragraph' ),
					[
						'label' => __( 'Button', 'elementor' ),
						'removable' => [ 'part' => 'button' ],
						'fields' => [
							self::field( __( 'Button text', 'elementor' ), 'button', 'text' ),
							self::field( __( 'Button link', 'elementor' ), 'button', 'link' ),
						],
					],
				],
			],
			[
				'repeater' => 'features',
				'label' => __( 'Features', 'elementor' ),
				'item' => 'feature',
				'container' => 'features',
				'item_label' => [
					'part' => 'feature_text',
					'prop' => 'paragraph',
				],
				'item_fields' => [
					self::field( __( 'Text', 'elementor' ), 'feature_text', 'paragraph' ),
				],
				'list_fields' => [
					self::field( __( 'List icon', 'elementor' ), 'feature_icon', 'svg', true ),
				],
				'min' => self::MIN_FEATURES,
				'max' => self::MAX_FEATURES,
			],
		];
	}

	private static function field( string $label, string $part, string $prop, bool $removable = false ): array {
		$field = [
			'label' => $label,
			'target' => [
				'part' => $part,
				'prop' => $prop,
			],
		];

		if ( $removable ) {
			$field['removable'] = true;
		}

		return $field;
	}

	private static function root_default_style(): Style_Definition {
		return Style_Definition::make()
			->add_variant(
				Style_Variant::make()->set_breakpoint( self::DESKTOP )->add_props( [
					'flex-direction' => String_Prop_Type::generate( 'column' ),
					'gap' => self::px( self::ROOT_GAP_PX ),
					'padding' => self::px( self::ROOT_PADDING_PX ),
				] )
			)
			->add_variant(
				Style_Variant::make()->set_breakpoint( self::MOBILE )->add_props( [
					'padding' => self::px( self::ROOT_MOBILE_PADDING_PX ),
				] )
			);
	}

	private static function card_style_preset(): Preset {
		return Preset::make( 'card_style' )
			->label( __( 'Card style', 'elementor' ) )
			->default( 'plain' )
			->options( [
				Preset_Option::make( 'plain' )
					->label( __( 'Plain', 'elementor' ) )
					->style( 'root', self::style( [ 'border-style' => String_Prop_Type::generate( 'none' ) ] ) ),
				Preset_Option::make( 'card' )
					->label( __( 'Card', 'elementor' ) )
					->style( 'root', self::style( [
						'border-style' => String_Prop_Type::generate( 'solid' ),
						'border-width' => self::px( self::BORDER_PX ),
						'border-color' => Color_Prop_Type::generate( self::BORDER_COLOR ),
						'border-radius' => self::px( self::RADIUS_PX ),
					] ) ),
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
}
