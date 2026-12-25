<?php
namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Posts (Pro, classic and cards skins) → the atomic collection loop: the legacy query as the loop query, the columns
 * and gaps as the layout grid, and one loop item with the post's image, title, meta, excerpt and read-more link, each
 * bound to the post dynamic tags.
 */
class Posts_Mapper extends Widget_Mapper_Base {
	const LAYOUT = 'layout';
	const ITEM = 'item';
	const IMAGE = 'image';
	const TEXT = 'text';
	const TITLE = 'title';
	const META = 'meta';
	const EXCERPT = 'excerpt';
	const READ_MORE = 'read-more';

	const REQUIRED_TYPES = [ 'e-collection-loop', 'e-collection-loop-layout', 'e-collection-loop-item' ];
	const SKINS = [ 'classic', 'cards' ];

	/** Legacy `--grid-column-gap` / `--grid-row-gap` defaults and the stylesheet's part defaults. */
	// Pro's `columns` control: 3 on desktop, 2 on tablet and 1 on mobile unless the template says otherwise.
	const DEFAULT_COLUMNS = [
		Legacy_Css_Collector::DESKTOP => 3,
		'tablet' => 2,
		'mobile' => 1,
	];
	const DEFAULT_COLUMN_GAP = '30px';
	const DEFAULT_ROW_GAP = '35px';
	const DEFAULT_IMAGE_GAP = '20px';
	const DEFAULT_SIDE_IMAGE_WIDTH = '25%';

	const META_TAGS = [
		'author' => 'author-name',
		'date' => 'post-date',
		'time' => 'post-time',
		'comments' => 'comments-number',
		'modified' => 'post-date',
	];

	const ORDERBY = [ 'post_date', 'post_title', 'menu_order', 'modified', 'comment_count', 'rand' ];

	private string $skin = 'classic';

	public function get_legacy_type(): string {
		return 'posts';
	}

	protected function get_variable_routes(): array {
		return parent::get_variable_routes() + [
			'--grid-column-gap' => [
				'target' => self::LAYOUT,
				'property' => 'column-gap',
			],
			'--grid-row-gap' => [
				'target' => self::LAYOUT,
				'property' => 'row-gap',
			],
			'--grid-template-columns' => [
				'target' => self::LAYOUT,
				'property' => 'grid-template-columns',
			],
			'--item-display' => false,
			'--read-more-alignment' => false,
		];
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-post' => self::base( self::ITEM ),
			' .elementor-post:hover' => self::hover( self::ITEM ),
			' .elementor-post__card' => self::base( self::ITEM ),
			' .elementor-post__card:hover' => self::hover( self::ITEM ),
			' .elementor-post:hover .elementor-post__card' => self::hover( self::ITEM ),
			' .elementor-posts-container .elementor-post__thumbnail' => self::base( self::IMAGE ),
			' .elementor-post__thumbnail' => self::base( self::IMAGE ),
			' .elementor-post__thumbnail__link' => self::base( self::IMAGE ),
			'.elementor-posts--thumbnail-top .elementor-post__thumbnail__link' => self::base( self::IMAGE ),
			'.elementor-posts--thumbnail-left .elementor-post__thumbnail__link' => self::base( self::IMAGE ),
			'.elementor-posts--thumbnail-right .elementor-post__thumbnail__link' => self::base( self::IMAGE ),
			' .elementor-post__thumbnail img' => false,
			' .elementor-post:hover .elementor-post__thumbnail img' => false,
			' .elementor-post__text' => self::base( self::TEXT ),
			' .elementor-post__title' => self::base( self::TITLE ),
			' .elementor-post__title a' => self::base( self::TITLE ),
			' .elementor-post__excerpt' => self::base( self::EXCERPT ),
			' .elementor-post__excerpt p' => self::base( self::EXCERPT ),
			' .elementor-post__meta-data' => self::base( self::META ),
			' .elementor-post__meta-data span:before' => false,
			' .elementor-post__meta-data span + span:before' => false,
			' .elementor-post__read-more' => self::base( self::READ_MORE ),
			' a.elementor-post__read-more' => self::base( self::READ_MORE ),
			// The load-more button has no place in the loop item.
			' .elementor-button' => false,
			' .elementor-button:hover' => false,
			':after' => false,
			// Pagination, load more, the cards' badge and avatar have no place in the loop item.
			'~pagination|load-more|load_more|e-load-more|__badge|__avatar|elementor-post__card__' => false,
		];
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		foreach ( self::REQUIRED_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) ) {
				$context->note( 'The atomic loop needs Elementor Pro' );
				return null;
			}
		}

		$settings = $node['settings'] ?? [];
		$this->skin = in_array( $settings['_skin'] ?? '', self::SKINS, true ) ? $settings['_skin'] : 'classic';

		if ( ! in_array( $settings['_skin'] ?? 'classic', self::SKINS, true ) ) {
			$context->note( sprintf( 'The "%s" skin was converted as the classic one', $settings['_skin'] ) );
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$thumbnail = (string) $this->skin_setting( $settings, 'thumbnail', 'top' );
		$this->lay_out( $router, $settings, $thumbnail );

		if ( 'cards' === $this->skin ) {
			$context->note( 'The card badge and avatar were left out' );
		}

		if ( ! empty( $settings['pagination_type'] ) ) {
			$context->note( 'The pagination was left out' );
		}

		$item_children = [];

		if ( 'none' !== $thumbnail ) {
			$image = $this->make_image( $router, $settings, $context );

			if ( $image ) {
				$item_children[] = $image;
			}
		}

		$text_children = array_values( array_filter( [
			$this->make_title( $router, $settings, $context ),
			$this->make_meta( $router, $settings, $context ),
			$this->make_excerpt( $router, $settings, $context ),
			$this->make_read_more( $router, $settings, $context ),
		] ) );

		if ( ! empty( $text_children ) ) {
			$item_children[] = Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::TEXT ), $text_children ), 'Content' );
		}

		if ( empty( $item_children ) ) {
			$context->note( 'The posts show nothing' );
			return null;
		}

		$item = $context->make_node( 'e-collection-loop-item', [], $router->css( self::ITEM ), $item_children );
		$item['meta'] = [ 'required' => true ];
		$layout = $context->make_node( 'e-collection-loop-layout', [], $router->css( self::LAYOUT ), [ Conversion_Context::named( $item, 'Item' ) ] );
		$layout['meta'] = [ 'required' => true ];

		$loop = $context->make_node( 'e-collection-loop', [
			'query' => $this->query( $settings, $context ),
		], $router->css( self::ROOT ), [ $layout ], $node['id'] ?? null );

		if ( ! Dynamic_Mapper::is_valid( [ $loop ] ) ) {
			$context->note( 'The post dynamic tags could not be connected' );
			return null;
		}

		return [ $loop ];
	}

	/**
	 * The skin's control: `classic_columns`, `cards_columns`… The legacy widget prefixes every skin control.
	 *
	 * @return mixed
	 */
	private function skin_setting( array $settings, string $key, $fallback = null ) {
		$value = $settings[ $this->skin . '_' . $key ] ?? null;

		return null === $value || '' === $value ? $fallback : $value;
	}

	private function lay_out( Style_Router $router, array $settings, string $thumbnail ): void {
		$router->set( self::LAYOUT, 'display', 'grid' );
		$router->set( self::LAYOUT, 'grid-auto-rows', 'auto' );

		foreach ( self::DEFAULT_COLUMNS as $breakpoint => $default ) {
			$suffix = Legacy_Css_Collector::DESKTOP === $breakpoint ? '' : '_' . $breakpoint;
			$columns = $this->skin_setting( $settings, 'columns' . $suffix );

			if ( null !== $columns && (int) $columns > 0 ) {
				$router->set( self::LAYOUT, 'grid-template-columns', sprintf( 'repeat(%d, 1fr)', (int) $columns ), $breakpoint );
			} else {
				$router->add_default( self::LAYOUT, 'grid-template-columns', sprintf( 'repeat(%d, 1fr)', $default ), $breakpoint );
			}
		}

		$router->add_default( self::LAYOUT, 'column-gap', self::DEFAULT_COLUMN_GAP );
		$router->add_default( self::LAYOUT, 'row-gap', self::DEFAULT_ROW_GAP );
		$router->gaps_to_shorthand( self::LAYOUT, self::DEFAULT_COLUMN_GAP );

		// Legacy's `.elementor-post` is a flex item of the grid; left/right images put the text beside the image.
		$is_side = in_array( $thumbnail, [ 'left', 'right' ], true );
		$router->set( self::ITEM, 'display', 'flex' );
		$router->set( self::ITEM, 'flex-direction', $is_side ? ( 'right' === $thumbnail ? 'row-reverse' : 'row' ) : 'column' );
		$router->add_default( self::ITEM, 'align-items', $is_side ? 'flex-start' : 'stretch' );
		$router->add_default( self::ITEM, 'padding', '0px' );

		$router->set( self::TEXT, 'display', 'flex' );
		$router->set( self::TEXT, 'flex-direction', 'column' );
		$router->set( self::TEXT, 'flex-grow', '1' );
		$router->add_default( self::TEXT, 'padding', '0px' );
		$router->rewrite( self::TEXT, 'width', fn() => [] );

		$router->add_default( self::TITLE, 'font-size', '18px' );
		$router->add_default( self::TITLE, 'margin', '0px' );
		$router->add_default( self::META, 'color', '#adadad' );
		$router->add_default( self::META, 'font-size', '12px' );
		$router->add_default( self::META, 'line-height', '1.3em' );
		$router->add_default( self::META, 'margin-bottom', '13px' );
		$router->set( self::META, 'display', 'flex' );
		$router->set( self::META, 'flex-wrap', 'wrap' );
		$router->set( self::META, 'gap', '0.5em' );
		$router->add_default( self::EXCERPT, 'color', '#777777' );
		$router->add_default( self::EXCERPT, 'font-size', '14px' );
		$router->add_default( self::EXCERPT, 'line-height', '1.5em' );
		$router->add_default( self::EXCERPT, 'margin-bottom', '10px' );
		$router->add_default( self::READ_MORE, 'font-size', '12px' );
		$router->add_default( self::READ_MORE, 'font-weight', '700' );
		$router->add_default( self::READ_MORE, 'align-self', 'flex-start' );

		// The legacy thumbnail is a box with the image covering it; `item_ratio` writes `padding-bottom: calc(R * 100%)`.
		$router->rewrite( self::IMAGE, 'padding-bottom', function ( $value ) {
			if ( preg_match( '/calc\(\s*([\d.]+)\s*\*\s*100%\s*\)/', $value, $m ) && (float) $m[1] > 0 ) {
				return [ 'aspect-ratio' => '100 / ' . round( (float) $m[1] * 100 ) ];
			}

			return [];
		} );
		$router->rewrite( self::IMAGE, 'transition', fn() => [] );
		$router->rewrite( self::IMAGE, 'overflow', fn() => [] );
		$router->rewrite( self::IMAGE, 'position', fn() => [] );
		$router->rewrite( self::IMAGE, 'display', fn() => [] );
		$router->rewrite( self::IMAGE, 'order', fn() => [] );
		$router->rewrite( self::IMAGE, 'flex-shrink', fn() => [] );
		$router->add_default( self::IMAGE, 'object-fit', 'cover' );
		$router->add_default( self::IMAGE, 'width', $is_side ? self::DEFAULT_SIDE_IMAGE_WIDTH : '100%' );
		$router->add_default( self::IMAGE, 'flex-shrink', '0' );

		if ( $is_side ) {
			// The image keeps its DOM place (row-reverse for a right thumbnail), so the gap toward the text is the
			// image's inline end on the left and its inline start on the right, as the legacy stylesheet draws it.
			$gap_side = 'right' === $thumbnail ? 'margin-inline-start' : 'margin-inline-end';
			$router->rewrite( self::IMAGE, 'margin-right', fn( $value ) => [ 'margin-inline-end' => $value ] );
			$router->rewrite( self::IMAGE, 'margin-left', fn( $value ) => [ 'margin-inline-start' => $value ] );
			$router->add_default( self::IMAGE, $gap_side, self::DEFAULT_IMAGE_GAP );
		} else {
			$router->add_default( self::IMAGE, 'margin-bottom', self::DEFAULT_IMAGE_GAP );
		}
	}

	private function make_image( Style_Router $router, array $settings, Conversion_Context $context ): ?array {
		$dynamic = Dynamic_Mapper::tag( 'post-featured-image', $context );

		if ( null === $dynamic ) {
			return null;
		}

		$image = $context->make_node( 'e-image', [
			'image' => [
				'src' => [ 'url' => \Elementor\Utils::get_placeholder_image_src() ],
				'size' => (string) $this->skin_setting( $settings, 'thumbnail_size_size', 'medium' ),
			],
			'link' => $this->post_link( $settings, $context ),
		], $router->css( self::IMAGE ) );
		$image['settings']['image']['value']['src'] = $dynamic;

		return Conversion_Context::named( $image, 'Image' );
	}

	private function make_title( Style_Router $router, array $settings, Conversion_Context $context ): ?array {
		if ( 'yes' !== $this->skin_setting( $settings, 'show_title', 'yes' ) ) {
			return null;
		}

		$dynamic = Dynamic_Mapper::tag( 'post-title', $context );

		if ( null === $dynamic ) {
			return null;
		}

		$tag = (string) $this->skin_setting( $settings, 'title_tag', 'h3' );
		$title = $context->make_node( 'e-heading', [
			'title' => 'Post title',
			'tag' => in_array( $tag, Heading_Mapper::TAGS, true ) ? $tag : 'h3',
			'link' => $this->post_link( $settings, $context ),
		], $router->css( self::TITLE ) );
		$title['settings']['title'] = $dynamic;

		return Conversion_Context::named( $title, 'Title' );
	}

	private function make_meta( Style_Router $router, array $settings, Conversion_Context $context ): ?array {
		$meta = $this->skin_setting( $settings, 'meta_data', [ 'date', 'comments' ] );
		$meta = is_array( $meta ) ? array_values( array_intersect( $meta, array_keys( self::META_TAGS ) ) ) : [];

		if ( empty( $meta ) ) {
			return null;
		}

		$separator = (string) $this->skin_setting( $settings, 'meta_separator', '///' );
		$parts = [];

		foreach ( $meta as $index => $key ) {
			$dynamic = Dynamic_Mapper::tag( self::META_TAGS[ $key ], $context );

			if ( null === $dynamic ) {
				continue;
			}

			if ( ! empty( $parts ) && '' !== trim( $separator ) ) {
				$parts[] = $context->make_node( 'e-paragraph', [
					'paragraph' => $separator,
					'tag' => 'span',
				] );
			}

			$part = $context->make_node( 'e-paragraph', [
				'paragraph' => ucfirst( $key ),
				'tag' => 'span',
			] );
			$part['settings']['paragraph'] = $dynamic;
			$parts[] = Conversion_Context::named( $part, ucfirst( $key ) );
		}

		if ( empty( $parts ) ) {
			return null;
		}

		return Conversion_Context::named( $context->make_node( 'e-flexbox', [], $router->css( self::META ), $parts ), 'Meta' );
	}

	private function make_excerpt( Style_Router $router, array $settings, Conversion_Context $context ): ?array {
		if ( 'yes' !== $this->skin_setting( $settings, 'show_excerpt', 'yes' ) ) {
			return null;
		}

		$dynamic = Dynamic_Mapper::tag( 'post-excerpt', $context );

		if ( null === $dynamic ) {
			return null;
		}

		$length = (int) $this->skin_setting( $settings, 'excerpt_length', 0 );

		if ( $length > 0 && array_key_exists( 'max_length', $dynamic['value']['settings'] ) ) {
			$dynamic['value']['settings']['max_length'] = [
				'$$type' => 'number',
				'value' => $length,
			];
		}

		$excerpt = $context->make_node( 'e-paragraph', [
			'paragraph' => 'Post excerpt',
			'tag' => 'p',
		], $router->css( self::EXCERPT ) );
		$excerpt['settings']['paragraph'] = $dynamic;

		return Conversion_Context::named( $excerpt, 'Excerpt' );
	}

	private function make_read_more( Style_Router $router, array $settings, Conversion_Context $context ): ?array {
		if ( 'yes' !== $this->skin_setting( $settings, 'show_read_more', 'yes' ) ) {
			return null;
		}

		$text = (string) $this->skin_setting( $settings, 'read_more_text', 'Read More »' );
		$link = $this->post_link( $settings, $context );

		if ( null === $link ) {
			return null;
		}

		return Conversion_Context::named( $context->make_node( 'e-paragraph', [
			'paragraph' => $text,
			'tag' => 'p',
			'link' => $link,
		], $router->css( self::READ_MORE ) ), 'Read more' );
	}

	/**
	 * A link to the post: the `post-url` tag as the destination.
	 */
	private function post_link( array $settings, Conversion_Context $context ): ?array {
		$dynamic = Dynamic_Mapper::tag( 'post-url', $context );

		if ( null === $dynamic ) {
			return null;
		}

		return [
			'$$type' => 'link',
			'value' => [
				'destination' => $dynamic,
				'isTargetBlank' => [
					'$$type' => 'boolean',
					'value' => 'yes' === $this->skin_setting( $settings, 'open_new_tab', '' ),
				],
			],
		];
	}

	/**
	 * The legacy `posts_*` query group as the loop query. Term and author ids are the site's own, like in legacy.
	 */
	private function query( array $settings, Conversion_Context $context ): array {
		$post_type = (string) ( $settings['posts_post_type'] ?? 'post' );
		$per_page = (int) $this->skin_setting( $settings, 'posts_per_page', 6 );

		$query = [
			'template_type' => 'post',
			'posts_per_page' => $per_page > 0 ? $per_page : 6,
		];

		switch ( $post_type ) {
			case 'current_query':
				$query['source'] = 'current_query';
				break;

			case 'by_id':
				$query['source'] = 'manual';
				$query['selection'] = $this->posts( (array) ( $settings['posts_posts_ids'] ?? [] ) );
				break;

			case 'related':
				$context->note( 'The related-posts query became the latest posts' );
				$query['source'] = 'post';
				break;

			default:
				$query['source'] = post_type_exists( $post_type ) ? $post_type : 'post';
		}

		if ( in_array( $query['source'], [ 'current_query' ], true ) ) {
			return $query;
		}

		$orderby = (string) ( $settings['posts_orderby'] ?? 'post_date' );
		$query['orderby'] = in_array( $orderby, self::ORDERBY, true ) ? $orderby : 'post_date';
		$query['order'] = 'asc' === strtolower( (string) ( $settings['posts_order'] ?? 'desc' ) ) ? 'asc' : 'desc';

		if ( 'manual' === $query['source'] ) {
			return $query;
		}

		$query['ignore_sticky_posts'] = 'yes' === ( $settings['posts_ignore_sticky_posts'] ?? 'yes' );
		$query['offset'] = (int) ( $settings['posts_offset'] ?? 0 );
		$query['avoid_duplicates'] = 'yes' === ( $settings['posts_avoid_duplicates'] ?? '' );

		$include = (array) ( $settings['posts_include'] ?? [] );
		$exclude = (array) ( $settings['posts_exclude'] ?? [] );
		$query['include_filters'] = array_values( array_filter( [
			in_array( 'terms', $include, true ) ? $this->terms_filter( (array) ( $settings['posts_include_term_ids'] ?? [] ) ) : null,
			in_array( 'authors', $include, true ) ? $this->authors_filter( (array) ( $settings['posts_include_authors'] ?? [] ) ) : null,
		] ) );
		$query['exclude_filters'] = array_values( array_filter( [
			in_array( 'current_post', $exclude, true ) ? [ 'key' => 'current_post' ] : null,
			in_array( 'manual_selection', $exclude, true ) ? [
				'key' => 'manual_selection',
				'values' => $this->posts( (array) ( $settings['posts_exclude_ids'] ?? [] ) ),
			] : null,
			in_array( 'terms', $exclude, true ) ? $this->terms_filter( (array) ( $settings['posts_exclude_term_ids'] ?? [] ) ) : null,
			in_array( 'authors', $exclude, true ) ? $this->authors_filter( (array) ( $settings['posts_exclude_authors'] ?? [] ) ) : null,
		] ) );

		return $query;
	}

	private function posts( array $ids ): array {
		$items = [];

		foreach ( $ids as $id ) {
			$post = get_post( (int) $id );

			if ( $post ) {
				$items[] = [
					'id' => (int) $post->ID,
					'label' => (string) $post->post_title,
				];
			}
		}

		return $items;
	}

	private function terms_filter( array $ids ): ?array {
		$values = [];
		$taxonomies = [];

		foreach ( $ids as $id ) {
			$term = get_term( (int) $id );

			if ( $term && ! is_wp_error( $term ) ) {
				$values[] = [
					'id' => (int) $term->term_id,
					'label' => (string) $term->name,
				];
				$taxonomies[ $term->taxonomy ] = $term->taxonomy;
			}
		}

		if ( empty( $values ) ) {
			return null;
		}

		return [
			'key' => 'terms',
			'values' => $values,
			'taxonomies' => array_values( $taxonomies ),
		];
	}

	private function authors_filter( array $ids ): ?array {
		$values = [];

		foreach ( $ids as $id ) {
			$user = get_userdata( (int) $id );

			if ( $user ) {
				$values[] = [
					'id' => (int) $user->ID,
					'label' => (string) $user->display_name,
				];
			}
		}

		if ( empty( $values ) ) {
			return null;
		}

		return [
			'key' => 'authors',
			'values' => $values,
		];
	}
}
