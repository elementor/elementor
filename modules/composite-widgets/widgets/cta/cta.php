<?php

namespace Elementor\Modules\CompositeWidgets\Widgets\Cta;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Attributes_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Icon_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Key_Value_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Link_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Url_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A call-to-action banner: label, title, text, an icon list, two buttons, a note and an image with a badge.
 * The slot under the buttons takes a form, store badges or a rating, and new copies start without it.
 */
class Cta {
	const ID = 'elementor/core/cta';
	const KEYWORDS = [ 'cta', 'call to action', 'banner', 'get started', 'sign up', 'contact', 'book', 'trial', 'newsletter' ];

	const DEFAULT_LINK = '#';
	const LIST_ICON = 'fa-solid fa-check';
	const LIST_ICON_LIBRARY = 'fa-solid';

	public static function definition(): Widget_Definition {
		$definition = Widget_Definition::make( self::ID )
			->title( __( 'Call to action', 'elementor' ) )
			->description( __( 'A call-to-action banner with a small label, a heading, a short text or a list of benefits, a main button and an optional second button, with an image beside, above or behind the text. Use it for "call to action", "get started", "book a call", "contact us", "sign up" or "free trial" sections, between page sections or right before the footer. Not for a homepage hero with several messages, a thin announcement strip, or a row of offers or plans with prices. It fills the width of its container, so give that container the page padding. A newsletter form, store badges or a rating go in its slot under the buttons; the slot is off until it is turned on in the widget settings. For an entrance, add an interaction to the root.', 'elementor' ) )
			->icon( 'eicon-call-to-action' )
			->category( 'v4-elements' )
			->detachable( true )
			->template( self::template() )
			->general( self::general() );

		Cta_Styles::add_to( $definition );

		return $definition;
	}

	private static function template(): array {
		return Element_Builder::make( 'e-flexbox' )
			->part( 'root' )
			->settings( [ 'tag' => String_Prop_Type::generate( 'section' ) ] )
			->children( [
				self::container( 'e-flexbox', 'content', __( 'Content', 'elementor' ) )
					->children( [
						self::container( 'e-flexbox', 'copy', __( 'Copy', 'elementor' ) )
							->children( [
								self::widget( 'e-paragraph', 'label', __( 'Label', 'elementor' ), [
									'paragraph' => Escaped_Html_Prop_Type::generate( __( "Let's talk", 'elementor' ) ),
								] ),
								self::widget( 'e-heading', 'title', __( 'Title', 'elementor' ), [
									'tag' => String_Prop_Type::generate( 'h2' ),
									'title' => Escaped_Html_Prop_Type::generate( __( 'Ready to start your next project?', 'elementor' ) ),
								] ),
								self::widget( 'e-paragraph', 'text', __( 'Text', 'elementor' ), [
									'paragraph' => Escaped_Html_Prop_Type::generate( __( "Tell us what you have in mind and we'll take it from there.", 'elementor' ) ),
								] ),
								self::container( 'e-flexbox', 'list', __( 'List', 'elementor' ) )
									->settings( self::role( 'list' ) )
									->children( [
										self::list_item( __( 'Reply in one working day', 'elementor' ) ),
										self::list_item( __( 'Clear price up front', 'elementor' ) ),
										self::list_item( __( 'One contact throughout', 'elementor' ) ),
									] )
									->build(),
							] )
							->build(),
						self::container( 'e-flexbox', 'act', __( 'Act', 'elementor' ) )
							->children( [
								self::container( 'e-flexbox', 'actions', __( 'Actions', 'elementor' ) )
									->children( [
										self::button( 'button', __( 'Button', 'elementor' ), __( 'Get started', 'elementor' ) ),
										self::button( 'second_button', __( 'Second button', 'elementor' ), __( 'Ask a question', 'elementor' ) ),
									] )
									->build(),
								// Off until the Extra content field adds it.
								self::container( 'e-flexbox', 'extra', __( 'Extra content', 'elementor' ) )->slot()->removed()->build(),
								self::widget( 'e-paragraph', 'note', __( 'Note', 'elementor' ), [
									'paragraph' => Escaped_Html_Prop_Type::generate( __( 'The first call is free. No commitment.', 'elementor' ) ),
								] ),
							] )
							->build(),
					] )
					->build(),
				self::container( 'e-div-block', 'media', __( 'Media', 'elementor' ) )
					->children( [
						self::widget( 'e-image', 'image', __( 'Image', 'elementor' ) ),
						self::widget( 'e-paragraph', 'badge', __( 'Badge', 'elementor' ), [
							'paragraph' => Escaped_Html_Prop_Type::generate( __( 'Now booking', 'elementor' ) ),
						] ),
					] )
					->build(),
			] )
			->build();
	}

	private static function list_item( string $text ): array {
		return self::container( 'e-flexbox', 'item', __( 'Item', 'elementor' ) )
			->settings( self::role( 'listitem' ) )
			->children( [
				self::widget( 'e-svg', 'icon', __( 'Icon', 'elementor' ), [
					'svg' => Icon_Prop_Type::generate( [
						'value' => String_Prop_Type::generate( self::LIST_ICON ),
						'library' => String_Prop_Type::generate( self::LIST_ICON_LIBRARY ),
					] ),
				] ),
				self::widget( 'e-paragraph', 'item_text', __( 'Item text', 'elementor' ), [
					'paragraph' => Escaped_Html_Prop_Type::generate( $text ),
				] ),
			] )
			->build();
	}

	private static function button( string $part, string $title, string $text ): array {
		return self::widget( 'e-button', $part, $title, [
			'text' => Escaped_Html_Prop_Type::generate( $text ),
			'link' => Link_Prop_Type::generate( [
				'destination' => Url_Prop_Type::generate( self::DEFAULT_LINK ),
			] ),
		] );
	}

	/**
	 * The list and its items are flexboxes, so screen readers learn they are a list from their roles.
	 */
	private static function role( string $role ): array {
		return [
			'attributes' => Attributes_Prop_Type::generate( [
				Key_Value_Prop_Type::generate( [
					'key' => String_Prop_Type::generate( 'role' ),
					'value' => String_Prop_Type::generate( $role ),
				] ),
			] ),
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
					self::part_field( __( 'Label', 'elementor' ), 'label', 'paragraph', true ),
					self::part_field( __( 'Title', 'elementor' ), 'title', 'title' ),
					self::part_field( __( 'Title tag', 'elementor' ), 'title', 'tag' ),
					self::part_field( __( 'Text', 'elementor' ), 'text', 'paragraph', true ),
				],
			],
			[
				'repeater' => 'items',
				'label' => __( 'Icon list', 'elementor' ),
				'item' => 'item',
				'container' => 'list',
				'min' => 0,
				'max' => 6,
				'item_fields' => [
					self::part_field( __( 'Icon', 'elementor' ), 'icon', 'svg', true ),
					self::part_field( __( 'Text', 'elementor' ), 'item_text', 'paragraph' ),
				],
			],
			[
				'section' => __( 'Image', 'elementor' ),
				'fields' => [
					self::group( __( 'Image', 'elementor' ), 'media', [
						self::part_field( __( 'Image', 'elementor' ), 'image', 'image' ),
					] ),
					self::part_field( __( 'Badge', 'elementor' ), 'badge', 'paragraph', true ),
				],
			],
			[
				'section' => __( 'Buttons', 'elementor' ),
				'fields' => [
					self::part_field( __( 'Main button', 'elementor' ), 'button', 'text' ),
					self::part_field( __( 'Main button link', 'elementor' ), 'button', 'link' ),
					self::group( __( 'Second button', 'elementor' ), 'second_button', [
						self::part_field( __( 'Second button', 'elementor' ), 'second_button', 'text' ),
						self::part_field( __( 'Second button link', 'elementor' ), 'second_button', 'link' ),
					] ),
				],
			],
			[
				'section' => __( 'Below the buttons', 'elementor' ),
				'fields' => [
					self::slot_field( __( 'Extra content', 'elementor' ), 'extra' ),
					self::part_field( __( 'Note', 'elementor' ), 'note', 'paragraph', true ),
				],
			],
		];
	}

	/**
	 * `$removable` is `true` when the field's show/hide button removes the field's own part.
	 */
	private static function part_field( string $label, string $part, string $prop, bool $removable = false ): array {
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

	/**
	 * A group's show/hide button removes `$part`, and its fields edit what is inside it.
	 */
	private static function group( string $label, string $part, array $fields ): array {
		return [
			'label' => $label,
			'removable' => [ 'part' => $part ],
			'fields' => $fields,
		];
	}

	/**
	 * A slot holds no value: its field shows and hides the slot, and opens it for editing.
	 */
	private static function slot_field( string $label, string $part ): array {
		return [
			'label' => $label,
			'target' => [ 'part' => $part ],
			'removable' => true,
		];
	}
}
