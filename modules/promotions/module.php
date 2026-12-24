<?php

namespace Elementor\Modules\Promotions;

use Elementor\Api;
use Elementor\Controls_Manager;
use Elementor\Core\Base\Module as Base_Module;
use Elementor\Core\Utils\Promotions\Filtered_Promotions_Manager;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Custom_Code_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Custom_Elements_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Fonts_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Icons_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Popups_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Editor_One_Submissions_Menu;
use Elementor\Modules\Promotions\AdminMenuItems\Go_Pro_Promotion_Item;
use Elementor\Modules\Promotions\Controls\Atomic_Promotion_Control;
use Elementor\Modules\Promotions\Conversion_Banner;
use Elementor\Modules\Promotions\Pointers\Birthday;
use Elementor\Modules\Promotions\Pointers\Promotional_Pointer;
use Elementor\Modules\Promotions\PropTypes\Promotion_Prop_Type;
use Elementor\Modules\Promotions\Widgets\Atomic_Carousel_Widget_Promotion;
use Elementor\Modules\Promotions\Widgets\Atomic_Form_Widget_Promotion;
use Elementor\Modules\Promotions\Widgets\Collection_Loop_Widget_Promotion;
use Elementor\Widgets_Manager;
use Elementor\Utils;
use Elementor\Includes\EditorAssetsAPI;
use Elementor\Plugin;
use Elementor\Modules\EditorOne\Classes\Menu_Config;
use Elementor\Modules\EditorOne\Classes\Menu_Data_Provider;
use Elementor\Modules\EditorOne\Classes\Subscription_Action;
use Elementor\Modules\EditorOne\Components\Admin_Menu_Structure;
use Elementor\Modules\EditorOne\Module as Editor_One_Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends Base_Module {

	const ADMIN_MENU_PRIORITY = 100;

	const ADMIN_MENU_PROMOTIONS_PRIORITY = 120;

	public static function is_active() {
		if ( Utils::has_pro() ) {
			return true;
		}

		return ! Utils::is_license_active();
	}

	public function get_name() {
		return 'promotions';
	}

	public function __construct() {
		parent::__construct();

		add_filter( 'elementor/editor/localize_settings', [ $this, 'add_v4_promotions_data' ] );

		add_action( 'admin_init', function (): void {
			$page = filter_input( INPUT_GET, 'page', FILTER_SANITIZE_FULL_SPECIAL_CHARS );

			if ( 'go_elementor_pro' === $page ) {
				$this->handle_external_redirects();
				return;
			}

			if ( Admin_Menu_Structure::UPGRADE_SLUGS[0] === $page && ! Editor_One_Module::is_admin_navigation_active() ) {
				$this->handle_external_redirects();
			}
		} );

		add_action( 'admin_menu', function (): void {
			if ( ! Editor_One_Module::is_admin_navigation_active() ) {
				return;
			}

			$hook = get_plugin_page_hook( Admin_Menu_Structure::UPGRADE_SLUGS[0], Menu_Config::ELEMENTOR_HOME_MENU_SLUG );

			if ( $hook ) {
				add_action( "load-{$hook}", [ $this, 'handle_external_redirects' ] );
			}
		}, 10008 );

		if ( Utils::has_pro() ) {
			add_action( 'elementor/editor/before_enqueue_scripts', [ $this, 'enqueue_react_data' ] );
			$this->register_atomic_promotions();

			return;
		}

		add_action( 'elementor/editor-one/menu/register', function ( Menu_Data_Provider $menu_data_provider ): void {
			$this->register_editor_one_menu_items( $menu_data_provider );
		} );

		add_filter( 'add_menu_classes', [ $this, 'override_one_menu_upgrade_label_during_sale' ] );
		add_filter( 'elementor_one/upgrade_url', [ $this, 'override_one_menu_upgrade_url' ] );

		add_action( 'elementor/widgets/register', function( Widgets_Manager $manager ): void {
			foreach ( Api::get_promotion_widgets() as $widget_data ) {
				$manager->register( new Widgets\Pro_Widget_Promotion( [], [
					'widget_name' => $widget_data['name'],
					'widget_title' => $widget_data['title'],
				] ) );
			}
		} );

		if ( Birthday::should_display_notice() ) {
			new Birthday();
		}

		if ( Promotional_Pointer::should_display_notice() ) {
			new Promotional_Pointer();
		}

		if ( ! Utils::has_pro() ) {
			Conversion_Banner::register_cache_invalidation_hooks();

			if ( Conversion_Banner::should_display_banner() ) {
				new Conversion_Banner();
			}
		}

		add_filter( 'elementor/editor/localize_settings', [ $this, 'add_editing_panel_sticky_promotion' ] );

		add_action( 'elementor/controls/register', function ( Controls_Manager $controls_manager ): void {
			$controls_manager->register( new Controls\Promotion_Control() );
		} );

		add_action( 'elementor/editor/before_enqueue_scripts', [ $this, 'enqueue_react_data' ] );
		add_action( 'elementor/editor/before_enqueue_scripts', [ $this, 'enqueue_editor_v4_alphachip' ] );

		$this->register_atomic_promotions();
	}

	public function handle_external_redirects() {
		$page = filter_input( INPUT_GET, 'page', FILTER_SANITIZE_FULL_SPECIAL_CHARS );
		if ( empty( $page ) ) {
			return;
		}

		if ( ! in_array( $page, [ 'go_elementor_pro', 'elementor-one-upgrade' ], true ) ) {
			return;
		}

		if ( Utils::has_pro() && ! Editor_One_Module::is_admin_navigation_active() ) {
			return;
		}

		add_filter( 'allowed_redirect_hosts', function ( $hosts, $host ) {
			if ( 'elementor.com' === $host || str_ends_with( $host, '.elementor.com' ) ) {
				$hosts[] = $host;
			}
			return $hosts;
		}, 10, 2 );

		wp_safe_redirect( $this->get_upgrade_redirect_url() );
		die;
	}

	public function get_upgrade_redirect_url(): string {
		$default_url = Subscription_Action::find_registered_external_upgrade_url() ?? Go_Pro_Promotion_Item::get_url();

		/**
		 * Upgrade sidebar redirect URL for Editor One.
		 *
		 * Internal extension point for Elementor packages (for example Elementor Pro). The URL must
		 * point to an elementor.com host so `wp_safe_redirect()` can run.
		 *
		 * @param string $url Redirect destination.
		 */
		$url = apply_filters( 'elementor_one/upgrade_url', $default_url );

		if ( ! is_string( $url ) || ! $this->is_allowed_upgrade_redirect_url( $url ) ) {
			return Go_Pro_Promotion_Item::get_url();
		}

		return $url;
	}

	private function is_allowed_upgrade_redirect_url( string $url ): bool {
		$host = wp_parse_url( $url, PHP_URL_HOST );

		if ( empty( $host ) || ! is_string( $host ) ) {
			return false;
		}

		return 'elementor.com' === $host || str_ends_with( $host, '.elementor.com' );
	}

	public function override_one_menu_upgrade_label_during_sale( $menu ) {
		$assets_data = Go_Pro_Promotion_Item::get_side_menu_assets_data();

		if ( empty( $assets_data['is_active'] ) || empty( $assets_data['label'] ) ) {
			return $menu;
		}

		global $submenu;

		$parent_slug = Menu_Config::ELEMENTOR_HOME_MENU_SLUG;
		$upgrade_slug = 'elementor-one-upgrade';

		if ( empty( $submenu[ $parent_slug ] ) ) {
			return $menu;
		}

		// With the admin navigation the empty placeholder shares the slug, so every labelled item is renamed.
		foreach ( $submenu[ $parent_slug ] as &$item ) {
			if ( ! isset( $item[2] ) || $upgrade_slug !== $item[2] || '' === (string) ( $item[0] ?? '' ) ) {
				continue;
			}

			$item[0] = esc_html( $assets_data['label'] ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
		}

		unset( $item );

		return $menu;
	}

	public function override_one_menu_upgrade_url( string $url ): string {
		$assets_data = Go_Pro_Promotion_Item::get_side_menu_assets_data();

		if ( ! empty( $assets_data['is_active'] ) ) {
			return Go_Pro_Promotion_Item::get_url();
		}

		return $url;
	}

	private function register_editor_one_menu_items( Menu_Data_Provider $menu_data_provider ) {
		$menu_data_provider->register_menu( new Editor_One_Custom_Elements_Menu() );
		$menu_data_provider->register_menu( new Editor_One_Submissions_Menu() );
		$menu_data_provider->register_menu( new Editor_One_Fonts_Menu() );
		$menu_data_provider->register_menu( new Editor_One_Icons_Menu() );
		$menu_data_provider->register_menu( new Editor_One_Custom_Code_Menu() );
		$menu_data_provider->register_menu( new Editor_One_Popups_Menu() );
	}

	public function enqueue_react_data(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$min_suffix = Utils::get_js_min_suffix();

		wp_enqueue_script(
			'e-react-promotions',
			ELEMENTOR_ASSETS_URL . 'js/e-react-promotions' . $min_suffix . '.js',
			[
				'react',
				'react-dom',
				'backbone-marionette',
				'elementor-editor-modules',
				'elementor-v2-ui',
				'elementor-v2-icons',
			],
			ELEMENTOR_VERSION,
			true
		);

		wp_set_script_translations( 'e-react-promotions', 'elementor' );

		wp_localize_script(
			'e-react-promotions',
			'elementorPromotionsData',
			$this->get_app_js_config()
		);
	}

	public function enqueue_editor_v4_alphachip(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$min_suffix = Utils::get_js_min_suffix();

		wp_enqueue_script(
			'editor-v4-opt-in-alphachip',
			ELEMENTOR_ASSETS_URL . 'js/editor-v4-opt-in-alphachip' . $min_suffix . '.js',
			[
				'react',
				'react-dom',
				'elementor-common',
				'elementor-v2-ui',
			],
			ELEMENTOR_VERSION,
			true
		);
	}

	private function get_app_js_config(): array {
		$editor_assets_api = new EditorAssetsAPI( $this->get_api_config() );
		$promotion_data = new PromotionData( $editor_assets_api );

		return $promotion_data->get_promotion_data();
	}

	private function get_api_config(): array {
		return [
			EditorAssetsAPI::ASSETS_DATA_URL => 'https://assets.elementor.com/free-to-pro-upsell/v1/free-to-pro-upsell.json',
			EditorAssetsAPI::ASSETS_DATA_TRANSIENT_KEY => '_elementor_free_to_pro_upsell',
			EditorAssetsAPI::ASSETS_DATA_KEY => 'free-to-pro-upsell',
		];
	}

	public function add_editing_panel_sticky_promotion( array $settings ): array {
		if ( ! Utils::has_pro() ) {
			$settings['editingPanelStickyPromotion'] = Sticky_Panel_Promotion::get_promotion_for_editor();
		}

		return $settings;
	}

	public function add_v4_promotions_data( array $settings ): array {
		if ( ! current_user_can( 'manage_options' ) ) {
			return $settings;
		}

		$editor_assets_api = new EditorAssetsAPI( $this->get_v4_promotions_api_config() );
		$promotion_data = new PromotionData( $editor_assets_api );

		$settings['v4Promotions'] = $promotion_data->get_v4_promotions_data();

		return $settings;
	}

	private function get_v4_promotions_api_config(): array {
		return [
			EditorAssetsAPI::ASSETS_DATA_URL => 'https://assets.elementor.com/packages/v1/promotions.json',
			EditorAssetsAPI::ASSETS_DATA_TRANSIENT_KEY => '_elementor_v4_promotions',
			EditorAssetsAPI::ASSETS_DATA_KEY => 'promotions',
		];
	}

	private function is_atomic_widgets_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( 'e_atomic_elements' );
	}

	private function get_atomic_promotion_configs(): array {
		return [
			[
				'key' => 'attributes',
				'label' => __( 'Attributes', 'elementor' ),
				'section' => 'settings',
				'priority' => 40,
			],
			[
				'key' => 'display-conditions',
				'label' => __( 'Display Conditions', 'elementor' ),
				'section' => 'settings',
				'priority' => 50,
			],
		];
	}

	private function should_register_core_atomic_panel_promotions(): bool {
		// Pro with an active license registers real atomic widgets (or its own panel
		// promotion layer). Core stubs caused duplicate panel entries after ED-25600.
		return ! Utils::has_pro() || ! Utils::is_license_active();
	}

	private function register_atomic_promotions(): void {
		if ( ! $this->should_register_core_atomic_panel_promotions() ) {
			return;
		}

		add_action( 'elementor/init', function(): void {
			if ( ! $this->is_atomic_widgets_active() ) {
				return;
			}

			add_filter(
				'elementor/atomic-widgets/props-schema',
				[ $this, 'inject_atomic_promotion_props' ]
			);

			foreach ( $this->get_atomic_promotion_configs() as $config ) {
				add_filter(
					'elementor/atomic-widgets/controls',
					fn( array $controls, $element ) => $this->inject_atomic_promotion_control( $controls, $element, $config ),
					$config['priority'],
					2
				);
			}
		} );

		( new Atomic_Form_Widget_Promotion() )->register();
		( new Collection_Loop_Widget_Promotion() )->register();
		( new Atomic_Carousel_Widget_Promotion() )->register();
	}

	public function inject_atomic_promotion_props( array $schema ): array {
		foreach ( $this->get_atomic_promotion_configs() as $config ) {
			$key = $config['key'];

			if ( isset( $schema[ $key ] ) ) {
				continue;
			}

			$schema[ $key ] = Promotion_Prop_Type::make( $key );
		}

		return $schema;
	}

	protected function inject_atomic_promotion_control( array $element_controls, $atomic_element, array $config ): array {
		$key = $config['key'];
		$schema = $atomic_element::get_props_schema();

		if ( ! array_key_exists( $key, $schema ) ) {
			return $element_controls;
		}

		foreach ( $element_controls as $item ) {
			if ( ! ( $item instanceof \Elementor\Modules\AtomicWidgets\Controls\Section ) ) {
				continue;
			}

			if ( $item->get_id() !== $config['section'] ) {
				continue;
			}

			$control = Atomic_Promotion_Control::make( $key )
				->set_label( $config['label'] )
				->set_meta( [
					'topDivider' => true,
				] );

			$item->add_item( $control );
			break;
		}

		return $element_controls;
	}
}
