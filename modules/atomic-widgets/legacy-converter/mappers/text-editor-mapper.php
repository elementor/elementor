<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Splits the editor's HTML into blocks: each paragraph becomes an `e-paragraph`, each heading an `e-heading`, and
 * anything else (lists, tables, quotes) stays a legacy Text Editor holding just that block. With more than one
 * block they sit in an `e-div-block` that carries the widget's styles, which the blocks inherit.
 */
class Text_Editor_Mapper extends Widget_Mapper_Base {
	const HEADING_TAGS = [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ];
	const BLOCK_GAP = '0.9em';

	public function get_legacy_type(): string {
		return 'text-editor';
	}

	protected function get_selector_routes(): array {
		return [
			' p' => self::base(),
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$blocks = self::split_blocks( (string) ( $settings['editor'] ?? '' ) );

		if ( empty( $blocks ) ) {
			$context->note( 'The text is empty' );
			return null;
		}

		// Atomic text keeps inline tags but not their `style` attributes.
		if ( preg_match( '/<[a-z][^>]*\sstyle\s*=/i', (string) ( $settings['editor'] ?? '' ) ) ) {
			$context->note( 'Inline text styles (such as a colored word) were left out' );
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		if ( 1 === count( $blocks ) && 'legacy' !== $blocks[0]['kind'] ) {
			return [ self::make_block( $blocks[0], $context, $router->css( self::ROOT ), $node['id'] ?? null ) ];
		}

		$router->add_default( self::ROOT, 'display', 'flex' );
		$router->add_default( self::ROOT, 'flex-direction', 'column' );
		$router->add_default( self::ROOT, 'gap', self::BLOCK_GAP );
		$router->add_default( self::ROOT, 'padding', '0px' );

		$block_nodes = array_map(
			fn( $block ) => self::make_block( $block, $context ),
			$blocks
		);

		return [
			$context->make_node( 'e-div-block', [], $router->css( self::ROOT ), $block_nodes, $node['id'] ?? null ),
		];
	}

	/**
	 * @return array<int, array{kind: string, tag: string, html: string}> `kind` is paragraph, heading or legacy.
	 */
	public static function split_blocks( string $html ): array {
		$html = trim( $html );

		if ( '' === $html ) {
			return [];
		}

		$document = new \DOMDocument();
		$previous = libxml_use_internal_errors( true );
		$document->loadHTML( '<?xml encoding="utf-8"?><div id="legacy-root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD );
		libxml_clear_errors();
		libxml_use_internal_errors( $previous );

		$root = $document->getElementById( 'legacy-root' );

		if ( ! $root ) {
			return [ self::block( 'paragraph', 'p', $html ) ];
		}

		$blocks = [];
		$inline = '';

		foreach ( iterator_to_array( $root->childNodes ) as $child ) { // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.
			$is_block = $child instanceof \DOMElement && ! self::is_inline( $child );

			if ( ! $is_block ) {
				$inline .= $document->saveHTML( $child );
				continue;
			}

			$blocks = self::flush_inline( $blocks, $inline );
			$inline = '';

			$tag = strtolower( $child->tagName ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.

			if ( 'p' === $tag ) {
				$blocks[] = self::block( 'paragraph', 'p', self::inner_html( $child ) );
			} elseif ( in_array( $tag, self::HEADING_TAGS, true ) ) {
				$blocks[] = self::block( 'heading', $tag, self::inner_html( $child ) );
			} else {
				$blocks[] = self::block( 'legacy', $tag, $document->saveHTML( $child ) );
			}
		}

		$blocks = self::flush_inline( $blocks, $inline );

		return array_values( array_filter( $blocks, fn( $block ) => ! self::is_blank( $block['html'] ) || 'legacy' === $block['kind'] ) );
	}

	/**
	 * Rich text (Text Editor, accordion content…) as atomic blocks; a block with no atomic counterpart (a list, a
	 * table) stays a legacy Text Editor.
	 *
	 * @return array[]
	 */
	public static function html_to_nodes( string $html, Conversion_Context $context ): array {
		return array_map( fn( $block ) => self::make_block( $block, $context ), self::split_blocks( $html ) );
	}

	public static function make_block( array $block, Conversion_Context $context, string $css = '', ?string $id = null ): array {
		switch ( $block['kind'] ) {
			case 'heading':
				return $context->make_node( 'e-heading', [
					'title' => $block['html'],
					'tag' => $block['tag'],
				], $css, [], $id );

			case 'paragraph':
				return $context->make_node( 'e-paragraph', [
					'paragraph' => $block['html'],
				], $css, [], $id );

			default:
				$context->note( sprintf( 'A <%s> block stayed a legacy Text Editor', $block['tag'] ) );

				return [
					'id' => Conversion_Context::generate_id(),
					'elType' => 'widget',
					'widgetType' => 'text-editor',
					'settings' => [ 'editor' => $block['html'] ],
					'elements' => [],
				];
		}
	}

	/**
	 * Nothing but tags, whitespace and non-breaking spaces (the editor's empty `<p>&nbsp;</p>`).
	 */
	private static function is_blank( string $html ): bool {
		$text = html_entity_decode( wp_strip_all_tags( $html ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );

		return '' === preg_replace( '/[\s\x{00A0}]+/u', '', $text );
	}

	private static function flush_inline( array $blocks, string $inline ): array {
		if ( ! self::is_blank( $inline ) ) {
			$blocks[] = self::block( 'paragraph', 'p', trim( $inline ) );
		}

		return $blocks;
	}

	private static function block( string $kind, string $tag, string $html ): array {
		return [
			'kind' => $kind,
			'tag' => $tag,
			'html' => trim( $html ),
		];
	}

	private static function inner_html( \DOMElement $element ): string {
		$html = '';

		foreach ( $element->childNodes as $child ) { // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.
			$html .= $element->ownerDocument->saveHTML( $child ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.
		}

		return $html;
	}

	private static function is_inline( \DOMElement $element ): bool {
		return in_array( strtolower( $element->tagName ), [ 'a', 'b', 'strong', 'i', 'em', 'u', 's', 'span', 'br', 'sup', 'sub', 'small', 'mark', 'code' ], true ); // phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase -- DOM API.
	}
}
