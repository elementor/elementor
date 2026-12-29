<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Modules\AtomicWidgets\Controls\Types\Html_Tag_Control;
use Elementor\Modules\AtomicWidgets\PropDependencies\Manager as Dependency_Manager;
use Elementor\Modules\AtomicWidgets\PropTypes\Html_Tag_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The `tag` prop and HTML Tag control shared by the atomic containers (flexbox, div block, grid).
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

	/**
	 * @param string $container_name How the description names the container, e.g. "flexbox".
	 * @param array  $layout_tags    The layout tags this container offers, a subset of Html_Tag_Prop_Type::LAYOUT_TAGS.
	 */
	public static function make_prop( string $container_name, array $layout_tags = Html_Tag_Prop_Type::LAYOUT_TAGS ): Html_Tag_Prop_Type {
		return Html_Tag_Prop_Type::make()
			->enum( Html_Tag_Prop_Type::get_container_tags( $layout_tags ) )
			->default( 'div' )
			->description( self::get_description( $container_name, $layout_tags ) )
			->set_dependencies( self::get_link_dependencies() );
	}

	public static function make_control( array $layout_tags = Html_Tag_Prop_Type::LAYOUT_TAGS ): Html_Tag_Control {
		return Html_Tag_Control::bind_to( 'tag' )
			->set_options( self::get_options( $layout_tags ) )
			->set_label( esc_html__( 'HTML Tag', 'elementor' ) )
			->set_fallback_labels( [
				'a' => 'a (link)',
			] );
	}

	public static function get_options( array $layout_tags = Html_Tag_Prop_Type::LAYOUT_TAGS ): array {
		$options = [];

		foreach ( $layout_tags as $tag ) {
			$options[] = [
				'value' => $tag,
				'label' => self::LAYOUT_TAG_LABELS[ $tag ] ?? $tag,
			];
		}

		foreach ( Html_Tag_Prop_Type::HEADING_TAGS as $tag ) {
			$options[] = [
				'value' => $tag,
				'label' => strtoupper( $tag ),
			];
		}

		$options[] = [
			'value' => Html_Tag_Prop_Type::PARAGRAPH_TAG,
			'label' => esc_html__( 'Paragraph', 'elementor' ),
		];

		$options[] = [
			'value' => Html_Tag_Prop_Type::INLINE_TAG,
			'label' => esc_html__( 'Inline (span)', 'elementor' ),
		];

		$options[] = [
			'value' => Html_Tag_Prop_Type::BUTTON_TAG,
			'label' => esc_html__( 'Button', 'elementor' ),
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
				'newValue' => Html_Tag_Prop_Type::generate( 'button' ),
			] )->where( [
				'operator' => 'not_exist',
				'path' => [ 'link', 'destination' ],
				'newValue' => Html_Tag_Prop_Type::generate( 'a' ),
			] )->get();
	}

	private static function get_description( string $container_name, array $layout_tags ): string {
		return sprintf(
			'The HTML tag for the %1$s container. Layout tags: %2$s. Text tags: h1-h6 when the container is one heading made of parts (for example a headline with a highlighted or rotating word), p when it is one paragraph made of parts (a price line, a stat sentence), span for an inline container inside such a heading or paragraph. button for a container that is a custom designed button. With h1-h6, p, span or button, every child should be inline: child containers and e-heading/e-paragraph children are saved with tag span, and block widgets (lists, tabs, forms, media players) do not belong inside. a (link) and button are also set automatically when the container has a link, which wins over the chosen tag.',
			$container_name,
			implode( ', ', $layout_tags )
		);
	}
}
