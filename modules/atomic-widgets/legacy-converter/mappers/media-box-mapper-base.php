<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Icon Box and Image Box: a media (icon or image), a title and a description, laid out by a position setting.
 *
 * They become the same atomic composition:
 *
 *     e-flexbox (the widget, with the wrapper's direction, alignment and gap)
 *       e-svg / e-image
 *       e-div-block (the content)
 *         e-heading
 *         e-paragraph
 */
abstract class Media_Box_Mapper_Base extends Widget_Mapper_Base {
	const WRAP = 'wrap';
	const MEDIA = 'media';
	const CONTENT = 'content';
	const TITLE = 'title';
	const DESCRIPTION = 'description';

	const BREAKPOINTS = [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ];

	/**
	 * @return array<string, string> breakpoint → top, bottom, start or end.
	 */
	abstract protected function get_positions( array $settings ): array;

	/**
	 * The media node, or null when the widget has none.
	 */
	abstract protected function make_media( array $settings, Style_Router $router, Conversion_Context $context ): ?array;

	/**
	 * The legacy stylesheet's text-align for a position, when the settings don't set one.
	 */
	protected function default_text_align( string $position ): string {
		return [
			'start' => 'start',
			'end' => 'end',
		][ $position ] ?? 'center';
	}

	/**
	 * Cross-axis alignment in a row, from the settings or the widget's CSS.
	 */
	protected function row_align_items( array $settings, string $breakpoint, Style_Router $router ): string {
		return $router->cascaded( self::WRAP, 'align-items', $breakpoint ) ?? 'flex-start';
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$media = $this->make_media( $settings, $router, $context );

		$this->lay_out( $settings, $router, null !== $media );
		$router->merge_target( self::WRAP, self::ROOT );

		$content = [];
		$title = (string) ( $settings['title_text'] ?? '' );
		$description = (string) ( $settings['description_text'] ?? '' );
		$link = self::link( $settings['link'] ?? null );

		if ( '' !== trim( $title ) ) {
			$tag = (string) ( $settings['title_size'] ?? 'h3' );

			// A p / div title is body text (as the heading mapper treats it); e-heading only takes heading tags.
			$content[] = in_array( $tag, Heading_Mapper::PARAGRAPH_TAGS, true )
				? $context->make_node( 'e-paragraph', [
					'paragraph' => $title,
					'tag' => 'p',
					'link' => $link,
				], $router->css( self::TITLE ) )
				: $context->make_node( 'e-heading', [
					'title' => $title,
					'tag' => in_array( $tag, Heading_Mapper::TAGS, true ) ? $tag : 'h3',
					'link' => $link,
				], $router->css( self::TITLE ) );
		}

		if ( '' !== trim( $description ) ) {
			$content[] = $context->make_node( 'e-paragraph', [
				'paragraph' => $description,
				'tag' => 'p',
			], $router->css( self::DESCRIPTION ) );
		}

		$nodes = [];

		if ( $media ) {
			$nodes[] = $media;
		}

		if ( ! empty( $content ) ) {
			$nodes[] = $context->make_node( 'e-div-block', [], $router->css( self::CONTENT ), $content );
		}

		// Nothing to show: no empty layout box.
		if ( empty( $nodes ) ) {
			return null;
		}

		return [
			$context->make_node( 'e-flexbox', [], $router->css( self::ROOT ), $nodes, $node['id'] ?? null ),
		];
	}

	/**
	 * Direction per breakpoint from the position; in a column the media follows the text alignment, in a row the
	 * vertical alignment. The content always fills the rest.
	 */
	private function lay_out( array $settings, Style_Router $router, bool $has_media ): void {
		$positions = $this->get_positions( $settings );
		$explicit = [];

		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$explicit[ $breakpoint ] = $router->cascaded( self::WRAP, 'text-align', $breakpoint );
		}

		$router->set( self::WRAP, 'display', 'flex' );
		// Only where the widget has no padding of its own (Advanced → Padding lands on ROOT).
		if ( ! $router->has( self::ROOT, 'padding' ) && ! $router->has( self::WRAP, 'padding' ) ) {
			$router->add_default( self::ROOT, 'padding', '0px' );
		}
		$router->add_default( self::CONTENT, 'flex-grow', '1' );
		$router->add_default( self::CONTENT, 'width', '100%' );

		foreach ( self::BREAKPOINTS as $breakpoint ) {
			$position = $has_media ? ( $positions[ $breakpoint ] ?? 'top' ) : 'top';
			$text_align = $explicit[ $breakpoint ] ?? $this->default_text_align( $position );
			$router->add_default( self::WRAP, 'text-align', $text_align, $breakpoint );

			$is_row = in_array( $position, [ 'start', 'end' ], true );
			$direction = [
				'top' => 'column',
				'bottom' => 'column-reverse',
				'start' => 'row',
				'end' => 'row-reverse',
			][ $position ];

			$router->set( self::WRAP, 'flex-direction', $direction, $breakpoint );
			$router->set(
				self::WRAP,
				'align-items',
				$is_row ? self::flex_value( $this->row_align_items( $settings, $breakpoint, $router ) ) : self::text_align_to_flex( $text_align ),
				$breakpoint
			);
			$router->set( self::CONTENT, 'align-self', 'stretch', $breakpoint );
		}
	}

	public static function text_align_to_flex( string $text_align ): string {
		switch ( trim( $text_align ) ) {
			case 'center':
				return 'center';
			case 'right':
			case 'end':
				return 'flex-end';
			default:
				return 'flex-start';
		}
	}

	protected static function flex_value( string $value ): string {
		return [
			'start' => 'flex-start',
			'end' => 'flex-end',
			'top' => 'flex-start',
			'bottom' => 'flex-end',
			'middle' => 'center',
		][ trim( $value ) ] ?? trim( $value );
	}
}
