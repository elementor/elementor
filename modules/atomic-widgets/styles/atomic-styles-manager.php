<?php

namespace Elementor\Modules\AtomicWidgets\Styles;

use Elementor\Core\Base\Document;
use Elementor\Core\Breakpoints\Breakpoint;
use Elementor\Core\Utils\Collection;
use Elementor\Modules\AtomicWidgets\Utils\Memo;
use Elementor\Modules\AtomicWidgets\Styles\CacheValidity\Cache_Validity;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Atomic_Styles_Manager {
	private static ?self $instance = null;

	/**
	 * @var array<string, array{styles: callable, path: array<string>}>
	 */
	private array $registered_styles_by_key = [];

	private Cache_Validity $cache_validity;

	private array $post_ids = [];

	private array $enqueued_post_ids = [];

	private CSS_Files_Manager $css_files_manager;

	const DEFAULT_BREAKPOINT = 'desktop';

	private array $fonts = [];

	private bool $is_persistent = true;

	public function __construct() {
		$this->cache_validity = new Cache_Validity();
		$this->css_files_manager = new CSS_Files_Manager( $this->cache_validity );
	}

	public static function instance() {
		if ( ! self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	public function register_hooks() {
		add_action( 'elementor/frontend/after_enqueue_post_styles', fn() => $this->enqueue_styles() );

		add_action( 'elementor/post/render', function( $post_id ) {
			$this->post_ids[ $post_id ] = $post_id;
		} );

		add_action( 'elementor/atomic-widgets/styles/clear', fn( array $path ) => $this->clear_styles( $path ) );

		/**
		 * Invalidate atomic widget styles cache validity without deleting CSS files on disk.
		 *
		 * @since 4.5.0
		 *
		 * @param array $path Cache validity path segments to invalidate.
		 */
		add_action( 'elementor/atomic-widgets/styles/invalidate', fn( array $path ) => $this->cache_validity->invalidate( $path ) );
	}

	public function render_in_request(): void {
		$this->is_persistent = false;
	}

	public function is_persistent(): bool {
		return $this->is_persistent;
	}

	public function register( array $path, callable $get_style_defs ) {
		$key = $this->convert_path_to_handle( $path );

		$this->registered_styles_by_key[ $key ] = [
			'get_styles' => $get_style_defs,
			'path' => $path,
		];
	}

	private function enqueue_styles() {
		if ( ! $this->has_post_ids_to_enqueue() ) {
			return;
		}

		$this->enqueued_post_ids = $this->post_ids;

		$this->cache_validity->defer_writes( fn() => $this->register_and_render_styles() );
	}

	private function register_and_render_styles(): void {
		do_action( 'elementor/atomic-widgets/styles/register', $this, array_values( $this->post_ids ) );

		$get_styles_memo = new Memo();

		$styles_by_key = Collection::make( $this->registered_styles_by_key )
			->map_with_keys( fn ( $style_params, $style_key ) => [
				$style_key => [
					'get_styles' => $get_styles_memo->memoize( $style_key, $style_params['get_styles'] ),
					'path' => $style_params['path'],
				],
			])
			->all();

		$this->before_render( $styles_by_key );

		$this->render( $styles_by_key );

		$this->after_render( $styles_by_key );
	}

	private function has_post_ids_to_enqueue(): bool {
		return ! empty( array_diff_key( $this->post_ids, $this->enqueued_post_ids ) );
	}

	private function before_render( array $styles_by_key ) {
		$this->fonts = [];

		if ( ! $this->is_persistent ) {
			return;
		}

		foreach ( $styles_by_key as $style_key => $style_params ) {
			$path = $style_params['path'];

			// This cache validity check is of the general style, and used to reset dependencies that can only be evaluated
			// upon the style rendering flow (i.e. when cache is invalid).
			// (the corresponding css files cache validity includes also the file's breakpoint in the cache keys array)
			if ( ! $this->cache_validity->is_valid( $path ) ) {
				Style_Fonts::make( $style_key )->clear();

				// We should validate it after this iteration
				$this->cache_validity->validate( $path, uniqid() );
			}
		}
	}

	private function render( array $styles_by_key ) {
		$group_by_breakpoint_memo = new Memo();
		$breakpoints = $this->get_breakpoints();

		foreach ( $breakpoints as $breakpoint_key ) {
			foreach ( $styles_by_key as $style_key => $style_params ) {
				$path = $style_params['path'];
				$render_css = fn() => $this->render_css_by_breakpoints( $style_params['get_styles'], $style_key, $breakpoint_key, $group_by_breakpoint_memo );

				$breakpoint_media = $this->get_breakpoint_media( $breakpoint_key );

				if ( ! $breakpoint_media ) {
					continue;
				}

				$breakpoint_path = array_merge( $path, [ $breakpoint_key ] );

				if ( ! $this->is_persistent ) {
					$this->enqueue_inline_css( $this->convert_path_to_handle( $breakpoint_path ), $render_css() );

					continue;
				}

				$version = $this->cache_validity->get_meta( $path );

				// `CSS_Files_Manager::get()` owns the per-breakpoint decision: it consults the
				// cache-validity leaf under `$breakpoint_path` (including the `should_exist`
				// meta), regenerates when the cache is invalid or when a should-be-present file
				// is missing on disk, and validates the leaf on success. See ED-24903.
				$style_file = $this->css_files_manager->get(
					$this->convert_path_to_handle( $breakpoint_path ),
					$breakpoint_media,
					$render_css,
					$breakpoint_path
				);

				if ( ! $style_file ) {
					continue;
				}

				wp_enqueue_style(
					$style_file->get_handle(),
					$style_file->get_url(),
					[],
					$version,
					$style_file->get_media()
				);
			}
		}
	}

	private function enqueue_inline_css( string $handle, string $css ): void {
		if ( empty( $css ) ) {
			return;
		}

		wp_register_style( $handle, false, [], ELEMENTOR_VERSION );
		wp_enqueue_style( $handle );
		wp_add_inline_style( $handle, $this->escape_style_closing_tags( $css ) );
	}

	private function escape_style_closing_tags( string $css ): string {
		$escaped_css = preg_replace( '/<\/(style)/i', '<\\\\/$1', $css );

		return is_string( $escaped_css ) ? $escaped_css : $css;
	}

	private function render_css( array $styles, string $style_key ) {
		return Styles_Renderer::make(
			Plugin::$instance->breakpoints->get_breakpoints_config()
		)->on_font_enqueue( $this->get_font_collector( $style_key ) )
			->render( $styles );
	}

	private function get_font_collector( string $style_key ): callable {
		if ( ! $this->is_persistent ) {
			return function( $font ) {
				$this->fonts = array_values( array_unique( array_merge( $this->fonts, [ $font ] ) ) );
			};
		}

		$style_fonts = Style_Fonts::make( $style_key );

		return fn( $font ) => $style_fonts->add( $font );
	}

	private function get_breakpoint_media( string $breakpoint_key ): ?string {
		$breakpoint_config = Plugin::$instance->breakpoints->get_breakpoints_config()[ $breakpoint_key ] ?? null;

		return $breakpoint_config ? Styles_Renderer::get_media_query( $breakpoint_config ) : 'all';
	}

	private function render_css_by_breakpoints( callable $get_styles, string $style_key, string $breakpoint_key, Memo $group_by_breakpoint_memo ) {
		$memo_key = $style_key . '-' . $breakpoint_key;
		$get_grouped_styles = $group_by_breakpoint_memo->memoize( $memo_key, fn() => $this->group_by_breakpoint( $get_styles() ) );
		$grouped_styles = $get_grouped_styles();

		return $this->render_css( $grouped_styles[ $breakpoint_key ] ?? [], $style_key );
	}

	private function group_by_breakpoint( $styles ) {
		return Collection::make( $styles )->reduce( function( $group, $style ) {
			Collection::make( $style['variants'] )->each( function( $variant ) use ( &$group, $style ) {
				$breakpoint = $variant['meta']['breakpoint'] ?? self::DEFAULT_BREAKPOINT;

				if ( empty( $breakpoint ) ) {
					$breakpoint = self::DEFAULT_BREAKPOINT;
				}

				if ( ! isset( $group[ $breakpoint ][ $style['id'] ] ) ) {
					$style_for_breakpoint = [
						'id' => $style['id'],
						'type' => $style['type'],
						'variants' => [],
					];

					if ( isset( $style['cssName'] ) ) {
						$style_for_breakpoint['cssName'] = $style['cssName'];
					}

					$group[ $breakpoint ][ $style['id'] ] = $style_for_breakpoint;
				}

				$group[ $breakpoint ][ $style['id'] ]['variants'][] = $variant;
			} );

			return $group;
		}, [] );
	}

	private function get_breakpoints() {
		return Collection::make( Plugin::$instance->breakpoints->get_breakpoints() )
			->map( fn( Breakpoint $breakpoint ) => $breakpoint->get_name() )
			->reverse()
			->prepend( self::DEFAULT_BREAKPOINT )
			->all();
	}

	private function after_render( array $styles_by_key ) {
		if ( $this->is_persistent ) {
			foreach ( $styles_by_key as $style_key => $style_params ) {
				$this->add_fonts_to_enqueue( $style_key );
			}
		}

		$this->enqueue_fonts();
	}

	private function add_fonts_to_enqueue( string $style_key ) {
		$style_fonts = Style_Fonts::make( $style_key );

		$this->fonts = array_unique(
			array_merge(
				$this->fonts,
				array_values( $style_fonts->get() )
			)
		);
	}

	private function enqueue_fonts() {
		foreach ( $this->fonts as $font ) {
			Plugin::instance()->frontend->enqueue_font( $font );
		}
	}

	private function clear_styles( array $path ) {
		$node = $this->cache_validity->get_node( $path );

		$this->clear_styles_by_node( $path, $node );

		$this->cache_validity->invalidate( $path );
	}

	private function clear_styles_by_node( array $path, $node ) {
		if ( ! $node ) {
			return;
		}

		if ( true === $node || $node['state'] ) {
			$this->css_files_manager->delete( $this->convert_path_to_handle( $path ) );
		}

		if ( is_bool( $node ) || empty( $node['children'] ) ) {
			return;
		}

		foreach ( $node['children'] as $child_key => $child_node ) {
			$this->clear_styles_by_node( array_merge( $path, [ $child_key ] ), $child_node );
		}
	}

	private function convert_path_to_handle( array $path ) {
		return implode( '-', $path );
	}
}
