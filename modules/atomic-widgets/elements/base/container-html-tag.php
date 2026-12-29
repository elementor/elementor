<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Modules\AtomicWidgets\Controls\Types\Html_Tag_Control;
use Elementor\Modules\AtomicWidgets\PropDependencies\Manager as Dependency_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The `tag` prop and HTML Tag control shared by the flexbox and div block containers.
 */
class Container_Html_Tag {
	const LAYOUT_TAG_LABELS = [
		'div' => 'Div',
		'header' => 'Header',
		'section' => 'Section',
		'article' => 'Article',
		'aside' => 'Aside',
		'footer' => 'Footer',
		'main' => 'Main',
		'nav' => 'Nav',
	];

	const HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];

	const INLINE_TAG = 'span';

	/**
	 * @param string $container_name How the description names the container, e.g. "flexbox".
	 */
	public static function make_prop( string $container_name ): String_Prop_Type {
		return String_Prop_Type::make()
			->enum( self::get_tags() )
			->default( 'div' )
			->description( self::get_description( $container_name ) )
			->set_dependencies( self::get_link_dependencies() );
	}

	public static function make_control(): Html_Tag_Control {
		return Html_Tag_Control::bind_to( 'tag' )
			->set_options( self::get_options() )
			->set_label( esc_html__( 'HTML Tag', 'elementor' ) )
			->set_fallback_labels( [
				'a' => 'a (link)',
			] );
	}

	public static function get_tags(): array {
		return array_merge(
			[ 'div', 'header', 'section', 'article', 'aside', 'footer', 'a', 'button', 'main', 'nav' ],
			self::HEADING_TAGS,
			[ self::INLINE_TAG ]
		);
	}

	public static function get_options(): array {
		$options = [];

		foreach ( self::LAYOUT_TAG_LABELS as $tag => $label ) {
			$options[] = [
				'value' => $tag,
				'label' => $label,
			];
		}

		foreach ( self::HEADING_TAGS as $tag ) {
			$options[] = [
				'value' => $tag,
				'label' => strtoupper( $tag ),
			];
		}

		$options[] = [
			'value' => self::INLINE_TAG,
			'label' => esc_html__( 'Inline (span)', 'elementor' ),
		];

		return $options;
	}

	/**
	 * A link wins over the chosen tag: an action link makes the container a `button`, any other link an `a`.
	 * The chosen tag comes back when the link is removed.
	 */
	private static function get_link_dependencies(): array {
		return Dependency_Manager::make( Dependency_Manager::RELATION_AND )
			->where( [
				'operator' => 'ne',
				'path' => [ 'link', 'destination' ],
				'nestedPath' => [ 'group' ],
				'value' => 'action',
				'newValue' => String_Prop_Type::generate( 'button' ),
			] )->where( [
				'operator' => 'not_exist',
				'path' => [ 'link', 'destination' ],
				'newValue' => String_Prop_Type::generate( 'a' ),
			] )->get();
	}

	private static function get_description( string $container_name ): string {
		return sprintf(
			'The HTML tag for the %1$s container. One of: %2$s, a (link), or button. Use h1-h6 only when the container is one heading made of inline parts (for example a headline with a highlighted or rotating word), and set the tag of every child container, e-heading and e-paragraph inside it to span. Use span for an inline part inside such a heading. Block widgets (lists, tabs, forms, media players) and e-grid containers do not belong inside an h1-h6 or span container: e-grid has no span tag, so use e-flexbox or e-div-block for child containers. a and button are set automatically when the container has a link, which wins over the chosen tag.',
			$container_name,
			implode( ', ', array_merge( array_keys( self::LAYOUT_TAG_LABELS ), self::HEADING_TAGS, [ self::INLINE_TAG ] ) )
		);
	}
}
