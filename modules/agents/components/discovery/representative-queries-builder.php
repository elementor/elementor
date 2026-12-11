<?php

namespace Elementor\Modules\Agents\Components\Discovery;

use Elementor\Modules\Agents\Classes\Post_Noindex;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Representative_Queries_Builder {

	const MAX_QUERIES = 5;

	const MAX_MENU_ITEMS = 2;

	const MAX_CATEGORIES = 2;

	public function build_queries_for_site(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$queries = [];

		$queries = array_merge( $queries, $this->get_site_overview_queries() );
		$queries = array_merge( $queries, $this->get_navigation_queries() );
		$queries = array_merge( $queries, $this->get_category_queries() );
		$queries = array_merge( $queries, $this->get_woocommerce_queries() );
		$queries = array_merge( $queries, $this->get_contact_query() );

		return $queries;
	}

	public function build_queries_for_mcp_server(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$site_name = $this->get_site_name();

		return [
			"Read pages and content from {$site_name}",
			"Search content on {$site_name}",
		];
	}

	public function build_queries_for_openapi(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$site_name  = $this->get_site_name();
		$queries    = [ "Get {$site_name} pages as JSON" ];
		$categories = $this->get_non_empty_categories();

		if ( ! empty( $categories ) ) {
			$first_cat = reset( $categories );
			$queries[] = "List {$first_cat->name} posts from {$site_name}";
		}

		if ( $this->is_woocommerce_active() ) {
			$queries[] = "Search {$site_name} products via API";
		}

		return $queries;
	}

	public function apply_filter_and_finalize( array $queries, string $entry_id, string $entry_type ): array {
		$context = [
			'entry_type'   => $entry_type,
			'site_name'    => get_bloginfo( 'name' ),
			'has_woo'      => $this->is_woocommerce_active(),
			'blog_public'  => get_option( 'blog_public' ),
		];

		$filtered = apply_filters( 'elementor/agents/ard/representative_queries', $queries, $entry_id, $context );

		if ( ! is_array( $filtered ) ) {
			$filtered = [];
		}

		return $this->sanitize_and_finalize( $filtered );
	}

	public function sanitize_and_finalize( array $queries ): array {
		$sanitized = [];

		foreach ( $queries as $query ) {
			if ( ! is_string( $query ) ) {
				continue;
			}

			$clean = sanitize_text_field( $query );

			if ( '' === trim( $clean ) ) {
				continue;
			}

			$sanitized[] = $clean;
		}

		$unique = $this->case_insensitive_unique( $sanitized );

		return array_slice( $unique, 0, self::MAX_QUERIES );
	}

	private function is_site_discouraged_from_indexing(): bool {
		return '0' === get_option( 'blog_public' );
	}

	private function get_site_overview_queries(): array {
		$site_name = $this->get_site_name();
		$queries   = [ "What is {$site_name}?" ];

		$tagline = get_bloginfo( 'description' );

		if ( '' !== $tagline ) {
			$queries[] = "What can I find at {$site_name}?";
		}

		return $queries;
	}

	private function get_navigation_queries(): array {
		$site_name = $this->get_site_name();
		$items     = $this->get_primary_menu_pages();

		if ( empty( $items ) ) {
			$items = $this->get_top_level_pages();
		}

		$queries = [];

		foreach ( array_slice( $items, 0, self::MAX_MENU_ITEMS ) as $item ) {
			$queries[] = "{$item['title']} at {$site_name}";
		}

		return $queries;
	}

	private function get_category_queries(): array {
		$site_name = $this->get_site_name();
		$queries   = [];

		if ( $this->is_woocommerce_active() ) {
			$product_categories = $this->get_product_categories();
			$post_categories    = $this->get_non_empty_categories();

			$product_count = min( 2, count( $product_categories ) );
			$post_count    = min( 1, count( $post_categories ) );

			$total = min( self::MAX_CATEGORIES, $product_count + $post_count );

			foreach ( array_slice( $product_categories, 0, $product_count ) as $category ) {
				if ( count( $queries ) >= $total ) {
					break;
				}
				$queries[] = "{$category->name} content on {$site_name}";
			}

			foreach ( array_slice( $post_categories, 0, $post_count ) as $category ) {
				if ( count( $queries ) >= $total ) {
					break;
				}
				$queries[] = "{$category->name} content on {$site_name}";
			}
		} else {
			$categories = $this->get_non_empty_categories();

			foreach ( array_slice( $categories, 0, self::MAX_CATEGORIES ) as $category ) {
				$queries[] = "{$category->name} content on {$site_name}";
			}
		}

		return $queries;
	}

	private function get_woocommerce_queries(): array {
		if ( ! $this->is_woocommerce_active() ) {
			return [];
		}

		$site_name = $this->get_site_name();
		$queries   = [ "What does {$site_name} sell?" ];

		$categories = $this->get_product_categories();

		if ( ! empty( $categories ) ) {
			$first_cat = reset( $categories );
			$queries[] = "{$first_cat->name} at {$site_name}";
		}

		return $queries;
	}

	private function get_contact_query(): array {
		$contact_page = $this->find_contact_page();

		if ( ! $contact_page ) {
			return [];
		}

		$site_name = $this->get_site_name();

		return [ "How to contact {$site_name}" ];
	}

	private function get_site_name(): string {
		$name = get_bloginfo( 'name' );

		return '' !== $name ? $name : 'this site';
	}

	private function get_primary_menu_pages(): array {
		$locations = get_nav_menu_locations();

		if ( empty( $locations['primary'] ) ) {
			return [];
		}

		$menu_items = wp_get_nav_menu_items( $locations['primary'] );

		if ( ! is_array( $menu_items ) ) {
			return [];
		}

		$front_page_id = $this->get_front_page_id();
		$pages         = [];

		foreach ( $menu_items as $item ) {
			if ( 0 !== (int) $item->menu_item_parent ) {
				continue;
			}

			if ( 'post_type' !== $item->type ) {
				continue;
			}

			if ( empty( $item->object_id ) ) {
				continue;
			}

			$post = get_post( $item->object_id );

			if ( ! $post || 'publish' !== $post->post_status ) {
				continue;
			}

			if ( $front_page_id && $post->ID === $front_page_id ) {
				continue;
			}

			if ( Post_Noindex::is_noindex( $post->ID ) ) {
				continue;
			}

			$pages[] = [
				'title' => wp_strip_all_tags( $item->title ),
				'id'    => $post->ID,
			];
		}

		return $pages;
	}

	private function get_top_level_pages(): array {
		$pages_query = get_posts( [
			'post_type'      => 'page',
			'post_status'    => 'publish',
			'posts_per_page' => 10,
			'orderby'        => 'menu_order',
			'order'          => 'ASC',
			'post_parent'    => 0,
		] );

		$front_page_id = $this->get_front_page_id();
		$pages         = [];

		foreach ( $pages_query as $post ) {
			if ( $front_page_id && $post->ID === $front_page_id ) {
				continue;
			}

			if ( Post_Noindex::is_noindex( $post->ID ) ) {
				continue;
			}

			$pages[] = [
				'title' => wp_strip_all_tags( $post->post_title ),
				'id'    => $post->ID,
			];
		}

		return $pages;
	}

	private function get_non_empty_categories(): array {
		$categories = get_categories( [
			'hide_empty' => true,
			'orderby'    => 'count',
			'order'      => 'DESC',
		] );

		$filtered = [];

		foreach ( $categories as $category ) {
			if ( $this->is_default_category( $category ) ) {
				continue;
			}

			if ( $this->is_category_noindex( $category ) ) {
				continue;
			}

			$filtered[] = $category;
		}

		return $filtered;
	}

	protected function get_product_categories(): array {
		if ( ! taxonomy_exists( 'product_cat' ) ) {
			return [];
		}

		$terms = get_terms( [
			'taxonomy'   => 'product_cat',
			'hide_empty' => true,
			'orderby'    => 'count',
			'order'      => 'DESC',
			'number'     => 5,
		] );

		if ( is_wp_error( $terms ) || ! is_array( $terms ) ) {
			return [];
		}

		$filtered = [];

		foreach ( $terms as $term ) {
			if ( $this->is_category_noindex( $term ) ) {
				continue;
			}

			$filtered[] = $term;
		}

		return $filtered;
	}

	private function find_contact_page(): ?\WP_Post {
		$contact_patterns = [ 'contact', 'contact-us', 'get-in-touch', 'reach-us' ];

		// 1. Try slug match
		foreach ( $contact_patterns as $pattern ) {
			$page = get_page_by_path( $pattern );

			if ( $page && 'publish' === $page->post_status && ! Post_Noindex::is_noindex( $page->ID ) ) {
				return $page;
			}
		}

		// 2. Try exact title match
		$title_patterns = [ 'Contact', 'Contact Us', 'Get in Touch' ];
		$pages = get_posts( [
			'post_type'      => 'page',
			'post_status'    => 'publish',
			'posts_per_page' => 5,
			'orderby'        => 'date',
			'order'          => 'DESC',
		] );

		foreach ( $pages as $page ) {
			if ( in_array( $page->post_title, $title_patterns, true ) && ! Post_Noindex::is_noindex( $page->ID ) ) {
				return $page;
			}
		}

		return null;
	}

	private function is_default_category( \WP_Term $category ): bool {
		$default_id = (int) get_option( 'default_category' );

		if ( $default_id === $category->term_id ) {
			return true;
		}

		if ( 'uncategorized' === strtolower( $category->slug ) ) {
			return true;
		}

		return false;
	}

	private function is_category_noindex( \WP_Term $term ): bool {
		if ( $this->is_yoast_noindex( $term ) ) {
			return true;
		}

		if ( $this->is_rank_math_noindex( $term ) ) {
			return true;
		}

		if ( $this->is_seopress_noindex( $term ) ) {
			return true;
		}

		if ( $this->is_aioseo_noindex( $term ) ) {
			return true;
		}

		return false;
	}

	private function is_yoast_noindex( \WP_Term $term ): bool {
		if ( ! class_exists( 'WPSEO_Taxonomy_Meta' ) ) {
			$wpseo_taxonomy_meta = get_option( 'wpseo_taxonomy_meta', [] );
			$per_term_value      = $wpseo_taxonomy_meta[ $term->taxonomy ][ $term->term_id ]['wpseo_noindex'] ?? null;

			if ( 'noindex' === $per_term_value ) {
				return true;
			}

			if ( 'index' === $per_term_value ) {
				return false;
			}
		} else {
			$per_term_value = \WPSEO_Taxonomy_Meta::get_term_meta( $term, $term->taxonomy, 'noindex' );

			if ( 'noindex' === $per_term_value ) {
				return true;
			}

			if ( 'index' === $per_term_value ) {
				return false;
			}
		}

		if ( class_exists( 'WPSEO_Options' ) ) {
			$taxonomy_noindex = \WPSEO_Options::get( 'noindex-tax-' . $term->taxonomy, false );

			if ( $taxonomy_noindex ) {
				return true;
			}
		} else {
			$wpseo_titles = get_option( 'wpseo_titles', [] );

			if ( ! empty( $wpseo_titles[ 'noindex-tax-' . $term->taxonomy ] ) ) {
				return true;
			}
		}

		return false;
	}

	private function is_rank_math_noindex( \WP_Term $term ): bool {
		$per_term_robots = get_term_meta( $term->term_id, 'rank_math_robots', true );

		if ( is_array( $per_term_robots ) && ! empty( $per_term_robots ) ) {
			return in_array( 'noindex', $per_term_robots, true );
		}

		if ( class_exists( 'RankMath\\Helper' ) && method_exists( 'RankMath\\Helper', 'get_settings' ) ) {
			$custom_robots = \RankMath\Helper::get_settings( 'titles.tax_' . $term->taxonomy . '_custom_robots' );

			if ( 'on' === $custom_robots ) {
				$taxonomy_robots = \RankMath\Helper::get_settings( 'titles.tax_' . $term->taxonomy . '_robots' );

				if ( is_array( $taxonomy_robots ) && in_array( 'noindex', $taxonomy_robots, true ) ) {
					return true;
				}
			}

			$global_robots = \RankMath\Helper::get_settings( 'titles.robots_global' );

			if ( is_array( $global_robots ) && in_array( 'noindex', $global_robots, true ) ) {
				return true;
			}

			$noindex_empty = \RankMath\Helper::get_settings( 'titles.noindex_empty_taxonomies' );

			if ( 'on' === $noindex_empty && 0 === (int) $term->count ) {
				return true;
			}
		} else {
			$rank_math_options = get_option( 'rank-math-options-titles', [] );

			$custom_robots = $rank_math_options[ 'tax_' . $term->taxonomy . '_custom_robots' ] ?? null;

			if ( 'on' === $custom_robots ) {
				$taxonomy_robots = $rank_math_options[ 'tax_' . $term->taxonomy . '_robots' ] ?? [];

				if ( is_array( $taxonomy_robots ) && in_array( 'noindex', $taxonomy_robots, true ) ) {
					return true;
				}
			}

			$global_robots = $rank_math_options['robots_global'] ?? [];

			if ( is_array( $global_robots ) && in_array( 'noindex', $global_robots, true ) ) {
				return true;
			}

			$noindex_empty = $rank_math_options['noindex_empty_taxonomies'] ?? 'on';

			if ( 'on' === $noindex_empty && 0 === (int) $term->count ) {
				return true;
			}
		}

		return false;
	}

	private function is_seopress_noindex( \WP_Term $term ): bool {
		$per_term_noindex = get_term_meta( $term->term_id, '_seopress_robots_index', true );

		if ( 'yes' === $per_term_noindex ) {
			return true;
		}

		if ( class_exists( 'SEOPress\\Services\\Options\\TitleOption' ) ) {
			try {
				$title_option = new \SEOPress\Services\Options\TitleOption();

				if ( method_exists( $title_option, 'getTaxonomyNoIndex' ) ) {
					$taxonomy_noindex = $title_option->getTaxonomyNoIndex( $term->taxonomy );

					if ( $taxonomy_noindex ) {
						return true;
					}
				}
			} catch ( \Exception $e ) {
				unset( $e );
			}
		}

		$seopress_titles = get_option( 'seopress_titles_option_name', [] );
		$taxonomy_config = $seopress_titles['seopress_titles_tax_titles'][ $term->taxonomy ] ?? [];
		$taxonomy_noindex = $taxonomy_config['noindex'] ?? false;

		if ( $taxonomy_noindex ) {
			return true;
		}

		return false;
	}

	private function is_aioseo_noindex( \WP_Term $term ): bool {
		$aioseo_dynamic = null;
		$aioseo_options = null;

		if ( function_exists( 'aioseo' ) ) {
			try {
				$aioseo_dynamic = aioseo()->dynamicOptions ?? null;
				$aioseo_options = aioseo()->options ?? null;
			} catch ( \Exception $e ) {
				unset( $e );
			}
		}

		if ( null === $aioseo_dynamic ) {
			$aioseo_dynamic_raw = get_option( 'aioseo_options_dynamic', '' );
			$aioseo_dynamic     = json_decode( $aioseo_dynamic_raw, true );
		}

		if ( null === $aioseo_options ) {
			$aioseo_options_raw = get_option( 'aioseo_options', '' );
			$aioseo_options     = json_decode( $aioseo_options_raw, true );
		}

		if ( is_array( $aioseo_dynamic ) ) {
			$taxonomy_config = $aioseo_dynamic['searchAppearance']['taxonomies'][ $term->taxonomy ] ?? [];

			if ( isset( $taxonomy_config['show'] ) && false === $taxonomy_config['show'] ) {
				return true;
			}

			$advanced = $taxonomy_config['advanced']['robotsMeta'] ?? [];

			if ( isset( $advanced['default'] ) && false === $advanced['default'] && isset( $advanced['noindex'] ) && true === $advanced['noindex'] ) {
				return true;
			}

			if ( isset( $advanced['default'] ) && false === $advanced['default'] ) {
				return false;
			}
		}

		if ( is_array( $aioseo_options ) ) {
			$global_robots = $aioseo_options['searchAppearance']['advanced']['globalRobotsMeta'] ?? [];

			if ( isset( $global_robots['default'] ) && false === $global_robots['default'] && isset( $global_robots['noindex'] ) && true === $global_robots['noindex'] ) {
				return true;
			}

			if ( 'category' === $term->taxonomy ) {
				$no_index_empty_cat = $aioseo_options['searchAppearance']['advanced']['noIndexEmptyCat'] ?? true;

				if ( $no_index_empty_cat && 0 === (int) $term->count ) {
					return true;
				}
			}
		}

		return false;
	}

	protected function is_woocommerce_active(): bool {
		return class_exists( 'WooCommerce' );
	}

	private function get_front_page_id(): ?int {
		if ( 'page' !== get_option( 'show_on_front' ) ) {
			return null;
		}

		$front_page_id = (int) get_option( 'page_on_front' );

		return $front_page_id > 0 ? $front_page_id : null;
	}

	private function case_insensitive_unique( array $items ): array {
		$seen   = [];
		$unique = [];

		foreach ( $items as $item ) {
			$lower = strtolower( $item );

			if ( in_array( $lower, $seen, true ) ) {
				continue;
			}

			$seen[]   = $lower;
			$unique[] = $item;
		}

		return $unique;
	}
}
