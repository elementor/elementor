<?php
namespace Elementor\Core\Files;

use Elementor\Core\Base\Document as Document_Base;
use Elementor\Core\Base\Elements_Iteration_Actions\Assets;
use Elementor\Core\Common\Modules\Ajax\Module as Ajax;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Core\Files\CSS\Regenerate_CSS_Process;
use Elementor\Core\Page_Assets\Data_Managers\Base as Page_Assets_Data_Manager;
use Elementor\Core\Responsive\Files\Frontend;
use Elementor\Plugin;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Elementor files manager.
 *
 * Elementor files manager handler class is responsible for creating files.
 *
 * @since 1.2.0
 */
class Manager {

	private $files = [];

	/**
	 * Whether `clear_cache()` already ran once during the current request.
	 *
	 * Only consulted when the `e_optimized_css_files` experiment is active, to
	 * collapse the multiple purges a single genuine update can trigger (e.g.
	 * Elementor's own DB upgrade purges at both upgrade-start and
	 * upgrade-complete, on top of the `upgrader_process_complete` hook).
	 *
	 * @var bool
	 */
	private $has_cleared_cache_this_request = false;

	/**
	 * @var Regenerate_CSS_Process
	 */
	private $regenerate_css_process;

	/**
	 * Files manager constructor.
	 *
	 * Initializing the Elementor files manager.
	 *
	 * @since 1.2.0
	 * @access public
	 */
	public function __construct() {
		$this->regenerate_css_process = new Regenerate_CSS_Process();

		$this->register_actions();
		$this->register_site_changed_hooks();
	}

	public function get_regenerate_css_process() {
		return $this->regenerate_css_process;
	}

	public function get( $class_name, $args ) {
		$id = $class_name . '-' . wp_json_encode( $args );

		if ( ! isset( $this->files[ $id ] ) ) {
			// Create an instance from dynamic args length.
			$reflection_class = new \ReflectionClass( $class_name );
			$this->files[ $id ] = $reflection_class->newInstanceArgs( $args );
		}

		return $this->files[ $id ];
	}

	/**
	 * On post delete.
	 *
	 * Delete post CSS immediately after a post is deleted from the database.
	 *
	 * Fired by `deleted_post` action.
	 *
	 * @since 1.2.0
	 * @access public
	 *
	 * @param string $post_id Post ID.
	 */
	public function on_delete_post( $post_id ) {
		if ( ! Utils::is_post_support( $post_id ) ) {
			return;
		}

		$css_file = Post_CSS::create( $post_id );

		$css_file->delete();
	}

	/**
	 * On export post meta.
	 *
	 * When exporting data using WXR, skip post CSS file meta key. This way the
	 * export won't contain the post CSS file data used by Elementor.
	 *
	 * Fired by `wxr_export_skip_postmeta` filter.
	 *
	 * @since 1.2.0
	 * @access public
	 *
	 * @param bool   $skip     Whether to skip the current post meta.
	 * @param string $meta_key Current meta key.
	 *
	 * @return bool Whether to skip the post CSS meta.
	 */
	public function on_export_post_meta( $skip, $meta_key ) {
		if ( Post_CSS::META_KEY === $meta_key ) {
			$skip = true;
		}

		return $skip;
	}

	/**
	 * Clear cache.
	 *
	 * Delete all meta containing files data. And delete the actual
	 * files from the upload directory.
	 *
	 * When the `e_optimized_css_files` experiment is active, repeated calls within
	 * the same request are collapsed into a single purge.
	 *
	 * @since 1.2.0
	 * @access public
	 */
	public function clear_cache() {
		$is_optimized_css_files_active = $this->is_optimized_css_files_active();

		if ( $is_optimized_css_files_active ) {
			if ( $this->has_cleared_cache_this_request ) {
				return;
			}

			$this->has_cleared_cache_this_request = true;
			$this->delete_orphaned_post_css_files();
		} else {
			$this->delete_all_css_files();
		}

		delete_post_meta_by_key( Post_CSS::META_KEY );
		delete_post_meta_by_key( Document_Base::CACHE_META_KEY );
		delete_post_meta_by_key( Assets::ASSETS_META_KEY );

		delete_option( Frontend::META_KEY );

		$this->reset_assets_data();

		Invalidation_Notifier::suppress( function () {
			/**
			 * Elementor clear files.
			 *
			 * Fires after Elementor clears files
			 *
			 * @since 2.1.0
			 */
			do_action( 'elementor/core/files/clear_cache' );
		} );

		if ( $is_optimized_css_files_active ) {
			Invalidation_Notifier::all( 'clear_cache' );
		}

		$this->schedule_css_regeneration();
	}

	private function schedule_css_regeneration() {
		if ( ! $this->is_optimized_css_files_active() ) {
			return;
		}

		if ( defined( 'WP_CLI' ) && WP_CLI ) {
			return;
		}

		if ( 'internal' === get_option( 'elementor_css_print_method' ) ) {
			return;
		}

		$this->regenerate_css_process->start();
	}

	private function delete_all_css_files() {
		$path = Base::get_base_uploads_dir() . Base::DEFAULT_FILES_DIR . '*';
		$file_paths = glob( $path );

		if ( ! is_array( $file_paths ) ) {
			return;
		}

		foreach ( $file_paths as $file_path ) {
			if ( is_file( $file_path ) ) {
				wp_delete_file( $file_path );
			}
		}
	}

	private function delete_orphaned_post_css_files() {
		$path = Base::get_base_uploads_dir() . Base::DEFAULT_FILES_DIR . 'post-*.css';
		$file_paths = glob( $path );

		if ( ! is_array( $file_paths ) ) {
			return;
		}

		$files_by_post_id = [];

		foreach ( $file_paths as $file_path ) {
			if ( ! is_file( $file_path ) ) {
				continue;
			}

			if ( preg_match( '/^post-(\d+)(?:-preview)?\.css$/', basename( $file_path ), $matches ) ) {
				$files_by_post_id[ (int) $matches[1] ][] = $file_path;
			}
		}

		if ( empty( $files_by_post_id ) ) {
			return;
		}

		_prime_post_caches( array_keys( $files_by_post_id ), false, false );

		foreach ( $files_by_post_id as $post_id => $post_files ) {
			if ( get_post( $post_id ) ) {
				continue;
			}

			foreach ( $post_files as $file_path ) {
				wp_delete_file( $file_path );
			}
		}
	}

	public function clear_custom_image_sizes() {
		if ( ! defined( 'BFITHUMB_UPLOAD_DIR' ) ) {
			return;
		}

		$upload_info = wp_upload_dir();
		$upload_dir = $upload_info['basedir'] . '/' . BFITHUMB_UPLOAD_DIR;

		$path = $upload_dir . '/*';

		foreach ( glob( $path ) as $file_path ) {
			wp_delete_file( $file_path );
		}
	}

	/**
	 * Register Ajax Actions
	 *
	 * Deprecated - use the Uploads Manager instead.
	 *
	 * @deprecated 3.5.0
	 *
	 * @param Ajax $ajax
	 */
	public function register_ajax_actions( Ajax $ajax ) {
		Plugin::$instance->modules_manager->get_modules( 'dev-tools' )->deprecation->deprecated_function( __METHOD__, '3.5.0' );

		Plugin::$instance->uploads_manager->register_ajax_actions( $ajax );
	}

	/**
	 * Ajax Unfiltered Files Upload
	 *
	 * Deprecated - use the Uploads Manager instead.
	 *
	 * @deprecated 3.5.0
	 */
	public function ajax_unfiltered_files_upload() {
		Plugin::$instance->modules_manager->get_modules( 'dev-tools' )->deprecation->deprecated_function( __METHOD__, '3.5.0' );

		Plugin::$instance->uploads_manager->enable_unfiltered_files_upload();
	}

	/**
	 * Register actions.
	 *
	 * Register filters and actions for the files manager.
	 *
	 * @since 1.2.0
	 * @access private
	 */
	private function register_actions() {
		add_action( 'deleted_post', [ $this, 'on_delete_post' ] );

		add_filter( 'wxr_export_skip_postmeta', [ $this, 'on_export_post_meta' ], 10, 2 );

		add_action( 'update_option_home', function () {
			$this->reset_assets_data();
		} );

		add_action( 'update_option_siteurl', function () {
			$this->reset_assets_data();
		} );

		add_action( 'rest_api_init', [ $this, 'register_endpoints' ] );
	}

	/**
	 * Reset Assets Data.
	 *
	 * Reset the page assets data.
	 *
	 * @since 3.3.0
	 * @access private
	 */
	private function reset_assets_data() {
		delete_option( Page_Assets_Data_Manager::ASSETS_DATA_KEY );
	}

	/**
	 * Register site-changed hooks.
	 *
	 * Purge the files cache whenever the site's plugins, theme or Elementor's
	 * own element-cache TTL setting change. Relocated here (from the
	 * `element-cache` module) because the module's Performance-tab setting
	 * does not actually govern this purge - it is a files/assets concern.
	 *
	 * Ungated: this registration is behaviour-neutral regardless of the
	 * `e_optimized_css_files` experiment.
	 *
	 * @since 3.33.0
	 * @access private
	 */
	private function register_site_changed_hooks() {
		add_action( 'activated_plugin', [ $this, 'clear_cache' ] );
		add_action( 'deactivated_plugin', [ $this, 'clear_cache' ] );
		add_action( 'switch_theme', [ $this, 'clear_cache' ] );
		add_action( 'upgrader_process_complete', [ $this, 'on_upgrader_process_complete' ], 10, 2 );

		add_action( 'update_option_elementor_element_cache_ttl', [ $this, 'clear_cache' ] );
	}

	/**
	 * On upgrader process complete.
	 *
	 * Fired by the `upgrader_process_complete` action, which WordPress also fires on
	 * mere update checks, translation updates, and bulk-update submissions with an
	 * empty item queue - none of which changed anything Elementor needs to purge for.
	 *
	 * When the `e_optimized_css_files` experiment is active, those false alarms are
	 * skipped. When inactive, behaviour is unchanged: always purge.
	 *
	 * WordPress passes the `hook_extra` array directly as the second argument to this
	 * action (see `WP_Upgrader::run()`), NOT nested under a `hook_extra` key - do not
	 * confuse this with `WP_Upgrader::$result['hook_extra']` accessed elsewhere.
	 *
	 * @since 3.33.0
	 * @access public
	 *
	 * @param \WP_Upgrader|false $upgrader   The upgrader instance, or false.
	 * @param array              $hook_extra The upgrade payload (`action`, `type`, `plugins`/`themes`/`plugin`/`theme`, `translations`, ...).
	 */
	public function on_upgrader_process_complete( $upgrader, $hook_extra ) {
		if ( $this->is_optimized_css_files_active() && ! $this->is_genuine_update( $hook_extra ) ) {
			return;
		}

		$this->clear_cache();
	}

	/**
	 * Whether the `upgrader_process_complete` payload represents a genuine plugin,
	 * theme or core update (as opposed to an update check, a translation update, or
	 * a bulk-update form submitted with nothing selected).
	 *
	 * @since 3.33.0
	 * @access private
	 *
	 * @param array $hook_extra The upgrade payload passed as the hook's second argument.
	 *
	 * @return bool
	 */
	private function is_genuine_update( $hook_extra ) {
		if ( empty( $hook_extra ) || ! is_array( $hook_extra ) ) {
			return false;
		}

		if ( 'translation' === ( $hook_extra['type'] ?? null ) || ! empty( $hook_extra['translations'] ) ) {
			return false;
		}

		if ( 'update' === ( $hook_extra['action'] ?? null ) && 'core' !== ( $hook_extra['type'] ?? null ) ) {
			$plugins = $this->get_updated_items( $hook_extra, 'plugins', 'plugin' );
			$themes = $this->get_updated_items( $hook_extra, 'themes', 'theme' );

			if ( empty( $plugins ) && empty( $themes ) ) {
				return false;
			}

			return $this->has_active_plugin( $plugins ) || $this->has_active_theme( $themes );
		}

		return true;
	}

	private function get_updated_items( array $hook_extra, $plural_key, $singular_key ) {
		$items = ! empty( $hook_extra[ $plural_key ] ) ? (array) $hook_extra[ $plural_key ] : [];

		if ( ! empty( $hook_extra[ $singular_key ] ) ) {
			$items[] = $hook_extra[ $singular_key ];
		}

		return $items;
	}

	private function has_active_plugin( array $plugins ) {
		if ( ! function_exists( 'is_plugin_active' ) && file_exists( ABSPATH . 'wp-admin/includes/plugin.php' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$mu_plugins = function_exists( 'get_mu_plugins' ) ? get_mu_plugins() : [];

		foreach ( $plugins as $plugin ) {
			if ( ! is_string( $plugin ) || '' === $plugin ) {
				continue;
			}

			if ( isset( $mu_plugins[ $plugin ] ) ) {
				return true;
			}

			if ( function_exists( 'is_plugin_active' ) && ( is_plugin_active( $plugin ) || is_plugin_active_for_network( $plugin ) ) ) {
				return true;
			}
		}

		return false;
	}

	private function has_active_theme( array $themes ) {
		$themes = array_filter( $themes, fn( $theme ) => is_string( $theme ) && '' !== $theme );

		if ( empty( $themes ) ) {
			return false;
		}

		if ( is_multisite() && is_network_admin() ) {
			return true;
		}

		$active_themes = [ get_stylesheet(), get_template() ];

		return ! empty( array_intersect( $themes, $active_themes ) );
	}

	/**
	 * Whether the `e_optimized_css_files` experiment is active.
	 *
	 * @since 3.33.0
	 * @access private
	 *
	 * @return bool
	 */
	private function is_optimized_css_files_active() {
		return Plugin::$instance->experiments->is_feature_active( 'e_optimized_css_files' );
	}

	/**
	 * Generate CSS.
	 *
	 * Generates CSS for all posts built with Elementor.
	 *
	 * @since 3.25.0
	 * @access public
	 */
	public function generate_css() {
		$batch_size = apply_filters( 'elementor/core/files/generate_css/batch_size', 100 );
		$processed_posts = 0;

		while ( true ) {
			$args = [
				'post_type' => get_post_types(),
				'posts_per_page' => $batch_size,
				'meta_query' => [
					[
						'key' => Document_Base::BUILT_WITH_ELEMENTOR_META_KEY,
						'compare' => 'EXISTS',
					],
				],
				'offset' => $processed_posts,
				'fields' => 'ids',
			];

			$query = new \WP_Query( $args );

			if ( empty( $query->posts ) ) {
				break;
			}

			foreach ( $query->posts as $post_id ) {
				$document = Plugin::$instance->documents->get_doc_for_frontend( $post_id );

				if ( $document ) {
					$css_file = Post_CSS::create( $post_id );
					$css_file->update();
				}
			}

			$processed_posts += $batch_size;
		}

		/**
		 * Elementor Generate CSS files.
		 *
		 * Fires after Elementor generates new CSS files
		 *
		 * @since 3.25.0
		 */
		do_action( 'elementor/core/files/after_generate_css' );
	}

	public function register_endpoints() {
		register_rest_route(
			'elementor/v1',
			'/cache',
			[
				'methods' => \WP_REST_Server::DELETABLE,
				'callback' => [ $this, 'clear_cache' ],
				'permission_callback' => function() {
					return current_user_can( 'manage_options' );
				},
			]
		);
	}
}
