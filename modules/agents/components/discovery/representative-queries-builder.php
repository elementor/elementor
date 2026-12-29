<?php

namespace Elementor\Modules\Agents\Components\Discovery;

use Elementor\Core\Utils\Woocommerce_Coming_Soon;
use Elementor\Modules\Agents\Classes\Post_Noindex;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Representative_Queries_Builder {

	const MAX_QUERIES = 5;

	const MIN_QUERIES = 2;

	const MAX_MENU_ITEMS = 2;

	const MAX_CATEGORIES = 2;

	private Prompt_Injection_Sanitizer $sanitizer;

	public function __construct( ?Prompt_Injection_Sanitizer $sanitizer = null ) {
		$this->sanitizer = $sanitizer ?? new Prompt_Injection_Sanitizer();
	}

	public function build_queries_for_site(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$groups = [
			$this->get_site_overview_queries(),
			$this->get_navigation_queries(),
			$this->get_category_queries(),
			$this->get_woocommerce_queries(),
			$this->get_contact_query(),
		];

		$queries = [];

		foreach ( $groups as $group ) {
			if ( ! empty( $group ) ) {
				$queries[] = $group[0];
			}
		}

		foreach ( $groups as $group ) {
			foreach ( array_slice( $group, 1 ) as $query ) {
				$queries[] = $query;
			}
		}

		if ( count( $queries ) < self::MIN_QUERIES ) {
			$site_name = $this->get_site_name();
			$queries[] = "Pages on {$site_name}";
		}

		return $queries;
	}

	public function build_queries_for_mcp_server(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$site_name = $this->get_site_name();

		return [
			"Connect an AI assistant to {$site_name} with MCP",
			"Work with {$site_name} content through MCP as a signed-in user",
		];
	}

	public function build_queries_for_openapi(): array {
		if ( $this->is_site_discouraged_from_indexing() ) {
			return [];
		}

		$site_name  = $this->get_site_name();
		$queries    = [ "Get {$site_name} pages as JSON" ];
		$categories = $this->get_non_empty_categories();

		foreach ( $categories as $category ) {
			if ( ! $this->is_safe( $category->name ) ) {
				continue;
			}

			$queries[] = "List {$category->name} posts from {$site_name}";
			break;
		}

		if ( count( $queries ) < self::MIN_QUERIES ) {
			$queries[] = "Search {$site_name} content as JSON";
		}

		return $queries;
	}

	public function apply_filter_and_finalize( array $queries, string $entry_id, string $entry_type ): array {
		$context = [
			'identifier'  => $entry_id,
			'site_name'   => $this->get_site_name(),
			'has_woo'     => $this->is_woocommerce_active(),
			'blog_public' => get_option( 'blog_public' ),
		];

		/**
		 * Filters the representative queries for an ARD catalog entry.
		 *
		 * The returned list is sanitized, deduped, and capped to 5 queries
		 * after this filter runs (see Representative_Queries_Builder::MAX_QUERIES).
		 * Queries that match prompt-injection patterns are dropped silently.
		 * Filters that must survive the cap should prepend their queries.
		 *
		 * @param string[] $queries    Representative queries before sanitization and capping.
		 * @param string   $entry_type Entry type string (e.g. 'llms.txt', 'openapi', 'mcp-server').
		 * @param array{
		 *     identifier: string,
		 *     site_name: string,
		 *     has_woo: bool,
		 *     blog_public: mixed
		 * } $context Context about the entry and site.
		 */
		$filtered = apply_filters( 'elementor/agents/ard/representative_queries', $queries, $entry_type, $context );

		if ( ! is_array( $filtered ) ) {
			return [];
		}

		$result  = $this->finalize_queries( $filtered );
		$queries = $result['queries'];

		if ( count( $queries ) < self::MIN_QUERIES && $result['dropped_flagged'] ) {
			$queries = $this->pad_queries_after_flagged_drop( $queries, $entry_type );
		}

		return $queries;
	}

	public function sanitize_and_finalize( array $queries ): array {
		return $this->finalize_queries( $queries )['queries'];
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

		$safe_items = [];

		foreach ( $items as $item ) {
			if ( $this->is_safe( $item['title'] ) ) {
				$safe_items[] = $item;
			}
		}

		$queries = [];

		foreach ( array_slice( $safe_items, 0, self::MAX_MENU_ITEMS ) as $item ) {
			$queries[] = "{$item['title']} at {$site_name}";
		}

		return $queries;
	}

	private function get_category_queries(): array {
		$site_name = $this->get_site_name();
		$queries   = [];
		$categories = $this->get_non_empty_categories();
		$safe_categories = [];

		foreach ( $categories as $category ) {
			if ( $this->is_safe( $category->name ) ) {
				$safe_categories[] = $category;
			}
		}

		foreach ( array_slice( $safe_categories, 0, self::MAX_CATEGORIES ) as $category ) {
			$queries[] = "{$category->name} content on {$site_name}";
		}

		return $queries;
	}

	private function get_woocommerce_queries(): array {
		if ( ! $this->is_woocommerce_active() || Woocommerce_Coming_Soon::is_enabled() ) {
			return [];
		}

		$site_name = $this->get_site_name();
		$queries   = [ "What does {$site_name} sell?" ];

		foreach ( $this->get_product_categories() as $category ) {
			if ( ! $this->is_safe( $category->name ) ) {
				continue;
			}

			$queries[] = "{$category->name} at {$site_name}";
			break;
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
		$name = wp_specialchars_decode( (string) get_bloginfo( 'name' ), ENT_QUOTES );

		if ( '' === $name || ! $this->is_safe( $name ) ) {
			return 'this site';
		}

		return $name;
	}

	private function is_safe( string $text ): bool {
		return ! $this->sanitizer->contains_injection( $text );
	}

	/**
	 * @param string[] $queries Queries after the filter.
	 * @return array{queries: string[], dropped_flagged: bool}
	 */
	private function finalize_queries( array $queries ): array {
		$sanitized       = [];
		$dropped_flagged = false;

		foreach ( $queries as $query ) {
			if ( ! is_string( $query ) ) {
				continue;
			}

			$decoded = wp_specialchars_decode( $query, ENT_QUOTES );

			if ( ! $this->is_safe( $decoded ) ) {
				$dropped_flagged = true;
				continue;
			}

			$clean = sanitize_text_field( $decoded );

			if ( '' === trim( $clean ) ) {
				continue;
			}

			if ( ! $this->is_safe( $clean ) ) {
				$dropped_flagged = true;
				continue;
			}

			$sanitized[] = $clean;
		}

		$unique = $this->case_insensitive_unique( $sanitized );

		return [
			'queries'         => array_slice( $unique, 0, self::MAX_QUERIES ),
			'dropped_flagged' => $dropped_flagged,
		];
	}

	/**
	 * @param string[] $queries    Queries after flagged drops.
	 * @param string   $entry_type Entry type string.
	 * @return string[]
	 */
	private function pad_queries_after_flagged_drop( array $queries, string $entry_type ): array {
		$site_name = $this->get_site_name();
		$fallbacks = $this->get_safe_fallback_queries( $entry_type, $site_name );

		foreach ( $fallbacks as $fallback ) {
			if ( count( $queries ) >= self::MIN_QUERIES ) {
				break;
			}

			$queries[] = $fallback;
		}

		$unique = $this->case_insensitive_unique( $queries );

		return array_slice( $unique, 0, self::MAX_QUERIES );
	}

	/**
	 * @return string[]
	 */
	private function get_safe_fallback_queries( string $entry_type, string $site_name ): array {
		if ( 'openapi' === $entry_type ) {
			return [
				"Get {$site_name} pages as JSON",
				"Search {$site_name} content as JSON",
			];
		}

		if ( 'mcp-server' === $entry_type ) {
			return [
				"Connect an AI assistant to {$site_name} with MCP",
				"Work with {$site_name} content through MCP as a signed-in user",
			];
		}

		return [
			"What is {$site_name}?",
			"Pages on {$site_name}",
		];
	}

	private function get_primary_menu_pages(): array {
		$menu_id = $this->resolve_menu_location_id();

		if ( ! $menu_id ) {
			return [];
		}

		$menu_items = wp_get_nav_menu_items( $menu_id );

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

			if ( ! $this->is_listable( $post ) ) {
				continue;
			}

			$pages[] = [
				'title' => wp_strip_all_tags( $item->title ),
				'id'    => $post->ID,
			];
		}

		return $pages;
	}

	private function resolve_menu_location_id(): int {
		$locations = get_nav_menu_locations();

		if ( empty( $locations ) || ! is_array( $locations ) ) {
			return 0;
		}

		/**
		 * Filters the ordered list of theme menu locations to try for
		 * representative navigation queries.
		 *
		 * @param string[] $preferred_locations Location keys in priority order.
		 */
		$preferred_locations = apply_filters(
			'elementor/agents/ard/menu_locations',
			[ 'primary', 'menu-1' ]
		);

		if ( ! is_array( $preferred_locations ) ) {
			$preferred_locations = [ 'primary', 'menu-1' ];
		}

		foreach ( $preferred_locations as $location ) {
			if ( ! empty( $locations[ $location ] ) ) {
				return (int) $locations[ $location ];
			}
		}

		$registered = array_keys( get_registered_nav_menus() );

		foreach ( $registered as $location ) {
			if ( ! empty( $locations[ $location ] ) ) {
				return (int) $locations[ $location ];
			}
		}

		return 0;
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

			if ( ! $this->is_listable( $post ) ) {
				continue;
			}

			$pages[] = [
				'title' => wp_strip_all_tags( $post->post_title ),
				'id'    => $post->ID,
			];
		}

		return $pages;
	}

	private function is_listable( \WP_Post $post ): bool {
		return ! Post_Noindex::is_noindex( $post->ID ) && ! Woocommerce_Coming_Soon::is_hidden_from_public( $post );
	}

	private function get_non_empty_categories(): array {
		if ( Woocommerce_Coming_Soon::is_whole_site_hidden() ) {
			return [];
		}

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

			if ( $page && 'publish' === $page->post_status && $this->is_listable( $page ) ) {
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
			if ( in_array( $page->post_title, $title_patterns, true ) && $this->is_listable( $page ) ) {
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
		} else {
			$rank_math_options = get_option( 'rank-math-options-titles', [] );

			$custom_robots = $rank_math_options[ 'tax_' . $term->taxonomy . '_custom_robots' ] ?? null;

			if ( 'on' === $custom_robots ) {
				$taxonomy_robots = $rank_math_options[ 'tax_' . $term->taxonomy . '_robots' ] ?? [];

				if ( is_array( $taxonomy_robots ) && in_array( 'noindex', $taxonomy_robots, true ) ) {
					return true;
				}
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
		$aioseo_dynamic_raw = get_option( 'aioseo_options_dynamic', '' );
		$aioseo_dynamic     = json_decode( $aioseo_dynamic_raw, true );

		if ( ! is_array( $aioseo_dynamic ) ) {
			return false;
		}

		$taxonomy_config = $aioseo_dynamic['searchAppearance']['taxonomies'][ $term->taxonomy ] ?? [];

		if ( isset( $taxonomy_config['show'] ) && false === $taxonomy_config['show'] ) {
			return true;
		}

		$advanced = $taxonomy_config['advanced']['robotsMeta'] ?? [];

		if ( isset( $advanced['default'] ) && false === $advanced['default'] && isset( $advanced['noindex'] ) && true === $advanced['noindex'] ) {
			return true;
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
			$lower = mb_strtolower( $item );

			if ( in_array( $lower, $seen, true ) ) {
				continue;
			}

			$seen[]   = $lower;
			$unique[] = $item;
		}

		return $unique;
	}
}
