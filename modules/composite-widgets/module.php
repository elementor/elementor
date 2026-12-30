<?php
namespace Elementor\Modules\CompositeWidgets;

use Elementor\Core\Base\Document;
use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Schema_Resolver;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Repeaters;
use Elementor\Modules\CompositeWidgets\Definitions\Site_Definitions_Registrar;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Handlers\Advanced_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Registry_Widget_Handler;
use Elementor\Modules\CompositeWidgets\Handlers\Widget_Handlers;
use Elementor\Modules\CompositeWidgets\Instance\Rendered_Widget_Parts;
use Elementor\Modules\CompositeWidgets\Interactions\Declared_Events;
use Elementor\Modules\CompositeWidgets\Interactions\Definition_Code_Effects;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\CompositeWidgets\Site\Legacy_Panel_Widgets;
use Elementor\Modules\CompositeWidgets\Site\Live_Copies_Notifier;
use Elementor\Modules\CompositeWidgets\Site\Widget_Visibility;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Initial_States;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Post_Widget_Ids;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Render_Classes;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Class_Map;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Style_Definitions;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Resolved_Widget_Settings;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Config_Parser;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Render_Parts;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Render_Settings;
use Elementor\Modules\CompositeWidgets\WidgetSettings\Widget_Scripts;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Widget_Styles_Registrar;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {
	const MODULE_NAME = 'composite-widgets';
	const EXPERIMENT_NAME = 'e_composite_widgets';
	const IMPORT_EXPORT_EXPERIMENT_NAME = 'e_composite_widgets_import_export';
	const REGISTER_HOOK = 'elementor/composite-widgets/register';
	const REGISTER_SITE_HOOK = 'elementor/composite-widgets/register-site';
	const REGISTER_HANDLERS_HOOK = 'elementor/composite-widgets/register-handlers';
	const CORE_DEFINITIONS = [
		Widgets\Icon_Button\Icon_Button::class,
		Widgets\Card\Card::class,
	];
	const EDITOR_DEFINITION_KEYS = [ 'id', 'version', 'source', 'title', 'icon', 'category', 'template', 'general', 'interactions', 'style', Widget_Definition::SETTINGS_KEY, Widget_Definition::INITIAL_STATES_KEY, Widget_Definition::EVENTS_KEY ];
	const EDITOR_KEYWORDS_KEY = 'keywords';
	const EDITOR_WIDGET_STYLES_KEY = 'widget_styles';
	const RENDER_DEFINITION_KEYS = [ 'id', 'title', 'style', Widget_Definition::INITIAL_STATES_KEY ];
	const INSERTABLE_KEY = 'insertable';
	const CAN_INSERT_FILTER = 'elementor/composite-widgets/can-insert';
	const PARTS_EDITABLE_KEY = 'parts_editable';
	const HAS_FRONTEND_HANDLERS_KEY = 'has_frontend_handlers';
	const NATIVE_WIDGETS_REVISION_KEY = 'native_widgets';
	const CAN_EDIT_PARTS_FILTER = 'elementor/composite-widgets/can-edit-parts';
	const SYNC_LOCKS_PRIORITY = 20;

	const PACKAGES = [
		'editor-composite-widgets',
	];

	private ?Widgets_Definitions_Registry $registry = null;
	private ?Closed_Structure $closed_structure = null;
	private ?Native_Widgets $native_widgets = null;
	private ?Widget_Handlers $widget_handlers = null;
	private Compiled_Definitions_Cache $definitions_cache;

	/**
	 * The site provider loads its saved widget documents while the registry is built, and each load runs
	 * the lock sync, which needs the registry: without this flag the build would start over without end.
	 *
	 * @var bool
	 */
	private bool $is_building_registry = false;

	public function get_name() {
		return self::MODULE_NAME;
	}

	/**
	 * Null while the experiment is off: the module isn't loaded, and widget instances are plain atoms.
	 */
	public static function get_active_closed_structure(): ?Closed_Structure {
		$module = Plugin::$instance->modules_manager->get_modules( self::MODULE_NAME );

		return $module instanceof self ? $module->get_closed_structure() : null;
	}

	/**
	 * Null while the experiment is off, like `get_active_closed_structure()`.
	 */
	public static function get_active_registry(): ?Widgets_Definitions_Registry {
		$module = Plugin::$instance->modules_manager->get_modules( self::MODULE_NAME );

		return $module instanceof self ? $module->get_registry() : null;
	}

	/**
	 * Null while the experiment is off: `<e-widget>` is then an unknown tag in MCP compositions.
	 */
	public static function get_active_widget_instance_expander(): ?Widget_Instance_Expander {
		$module = Plugin::$instance->modules_manager->get_modules( self::MODULE_NAME );

		return $module instanceof self
			? new Widget_Instance_Expander( fn () => $module->get_registry(), null, fn () => $module->get_widget_handlers() )
			: null;
	}

	/**
	 * Null while the experiment is off, like `get_active_closed_structure()`.
	 */
	public static function get_active_widget_handlers(): ?Widget_Handlers {
		$module = Plugin::$instance->modules_manager->get_modules( self::MODULE_NAME );

		return $module instanceof self ? $module->get_widget_handlers() : null;
	}

	/**
	 * Core's handlers for each group, then the owning plugins' replacements through the hook. Groups without an
	 * entry (other vendors) use the registry handler.
	 *
	 * @param callable $get_definitions Returns definitions by id, read only when a copy is checked.
	 */
	public static function make_widget_handlers( callable $get_definitions ): Widget_Handlers {
		$registry_handler = new Registry_Widget_Handler( $get_definitions );
		$advanced_handler = new Advanced_Widget_Handler();
		$handlers = new Widget_Handlers( $registry_handler );

		$handlers->register( Widget_Definition::GROUP_CORE, $registry_handler );
		$handlers->register( Widget_Definition::GROUP_PRO, $advanced_handler );
		$handlers->register( Widget_Definition::GROUP_SITE, $advanced_handler );

		do_action( self::REGISTER_HANDLERS_HOOK, $handlers );

		return $handlers;
	}

	/**
	 * Built on first use, after every plugin has hooked its handlers.
	 */
	public function get_widget_handlers(): Widget_Handlers {
		if ( null === $this->widget_handlers ) {
			$this->widget_handlers = self::make_widget_handlers( fn () => $this->definitions_cache->get() );
		}

		return $this->widget_handlers;
	}

	public static function get_experimental_data() {
		return [
			'name' => self::EXPERIMENT_NAME,
			'title' => esc_html__( 'Composite Widgets', 'elementor' ),
			'description' => esc_html__( 'Enable composite widgets: ready-made compositions of atomic elements.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		];
	}

	public static function is_active() {
		return Atomic_Widgets_Module::is_active();
	}

	public function __construct() {
		parent::__construct();

		$this->register_import_export_experiment();

		add_filter( 'elementor/favorites/widgets/available', fn ( array $available ) => array_merge( $available, $this->get_favoritable_widget_ids() ) );

		( new Definitions_REST_API( fn () => $this->get_editor_definitions() ) )->register_hooks();

		add_filter( 'elementor/editor/v2/packages', fn ( $packages ) => $this->add_packages( $packages ) );
		add_filter( 'elementor/editor/localize_settings', fn ( $settings ) => $this->add_editor_settings( $settings ) );
		add_filter( 'elementor/document/load/data', fn ( $data, $document ) => $this->sync_widget_locks( $data, $document ), self::SYNC_LOCKS_PRIORITY, 2 );

		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $this->add_native_widgets_revision( $parts ) );

		$definitions_cache = new Compiled_Definitions_Cache( fn () => $this->get_render_definitions() );
		$this->definitions_cache = $definitions_cache;

		( new Widget_Visibility( fn () => $this->get_widget_handlers() ) )->register_hooks();
		( new Legacy_Panel_Widgets() )->register_hooks();
		( new Definition_Code_Effects( fn () => $this->get_registry() ) )->register_hooks();
		( new Declared_Events( fn () => $this->get_registry(), $this->get_native_widgets() ) )->register_hooks();
		( new Widget_Config_Parser( $this->get_native_widgets() ) )->register_hooks();

		$rendered_parts = new Rendered_Widget_Parts();
		$rendered_parts->register_hooks();

		$resolved_settings = new Resolved_Widget_Settings( $this->get_native_widgets() );
		$resolved_settings->register_hooks();

		( new Widget_Render_Settings( $this->get_native_widgets(), $resolved_settings ) )->register_hooks();
		( new Widget_Render_Parts( $this->get_native_widgets(), $rendered_parts ) )->register_hooks();
		( new Widget_Scripts( $this->get_native_widgets() ) )->register_hooks();

		add_filter(
			Schema_Resolver::WIDGET_CONFIG_SCHEMA_FILTER,
			fn ( $schema, string $widget_id ) => $this->get_native_widgets()->has( $widget_id )
				? $this->get_native_widgets()->get_settings_schema( $widget_id )
				: $schema,
			10,
			2
		);

		$post_widget_ids = new Post_Widget_Ids();

		( new Widget_Render_Classes( fn () => $definitions_cache->get(), $rendered_parts, new Initial_States( $this->get_native_widgets(), $resolved_settings ) ) )->register_hooks();
		$post_widget_ids->register_hooks();
		( new Widget_Styles_Registrar( $definitions_cache, $post_widget_ids ) )->register_hooks();
		( new Live_Copies_Notifier() )->register_hooks();
	}

	public static function get_import_export_experimental_data(): array {
		return [
			'name' => self::IMPORT_EXPORT_EXPERIMENT_NAME,
			'title' => esc_html__( 'Composite Widgets Import/Export', 'elementor' ),
			'description' => esc_html__( 'Enable import and export of composite widgets.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		];
	}

	private function register_import_export_experiment(): void {
		Plugin::$instance->experiments->add_feature( self::get_import_export_experimental_data() );
	}

	/**
	 * The frontend renders widget classes and styles only, so the compiled cache keeps only what they read.
	 */
	private function get_render_definitions(): array {
		$keys = array_flip( self::RENDER_DEFINITION_KEYS );

		return array_map(
			fn ( array $definition ) => array_intersect_key( $definition, $keys ),
			$this->get_registry()->all()
		);
	}

	/**
	 * Archived definitions aren't insertable. Otherwise every definition is, unless its provider says no
	 * through the filter.
	 */
	public static function can_insert( array $definition ): bool {
		if ( ! empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] ) ) {
			return false;
		}

		return (bool) apply_filters( self::CAN_INSERT_FILTER, true, $definition );
	}

	/**
	 * Whether a copy's parts can be selected and edited one by one in the editor. When they can't, only the
	 * widget's own fields (general and quick edit, on the root) change the copy. Every definition can, unless
	 * its provider says no through the filter.
	 */
	public static function can_edit_parts( array $definition ): bool {
		return (bool) apply_filters( self::CAN_EDIT_PARTS_FILTER, true, $definition );
	}

	/**
	 * Built on first access, so every atomic element type is registered by the time definitions are validated.
	 * Site definitions come first, from the site provider (Elementor Pro), then code definitions.
	 */
	public function get_registry(): Widgets_Definitions_Registry {
		if ( null === $this->registry ) {
			$this->is_building_registry = true;

			try {
				$this->registry = new Widgets_Definitions_Registry(
					Widget_Definition_Validator::make( $this->get_native_widgets() ),
					new Definition_Migrator( Migrations_Orchestrator::make() ),
					fn ( Site_Definitions_Registrar $registrar ) => do_action( self::REGISTER_SITE_HOOK, $registrar )
				);

				$this->register_core_definitions( $this->registry );

				do_action( self::REGISTER_HOOK, $this->registry );
			} finally {
				$this->is_building_registry = false;
			}
		}

		return $this->registry;
	}

	public function get_native_widgets(): Native_Widgets {
		if ( null === $this->native_widgets ) {
			$this->native_widgets = Native_Widgets::make();
		}

		return $this->native_widgets;
	}

	public function get_closed_structure(): Closed_Structure {
		if ( null === $this->closed_structure ) {
			$this->closed_structure = new Closed_Structure( $this->get_registry() );
		}

		return $this->closed_structure;
	}

	private function register_core_definitions( Widgets_Definitions_Registry $registry ): void {
		foreach ( $this->get_native_widgets()->get_classes() as $widget_class ) {
			$registry->register( $widget_class::definition() );
		}
	}

	/**
	 * Activating or deactivating Pro changes the native widgets without changing Core's version.
	 */
	private function add_native_widgets_revision( array $parts ): array {
		$parts[ self::NATIVE_WIDGETS_REVISION_KEY ] = array_keys( $this->get_native_widgets()->get_classes() );

		return $parts;
	}

	/**
	 * Editor loads only, after the prop-type migrations.
	 */
	private function sync_widget_locks( $data, $document ) {
		if (
			$this->is_building_registry
			|| ! is_array( $data )
			|| ! $document instanceof Document
			|| ! Closed_Structure::contains_widget_root( $data )
			|| ! Plugin::$instance->editor->is_edit_mode( $document->get_main_id() )
		) {
			return $data;
		}

		return $this->get_closed_structure()->sync_locks( $data );
	}

	private function add_packages( array $packages ): array {
		return array_merge( $packages, self::PACKAGES );
	}

	private function add_editor_settings( array $settings ): array {
		$definitions = $this->get_editor_definitions();

		$settings['compositeWidgets'] = $definitions;

		if ( Legacy_Panel_Widgets::is_enabled() ) {
			$settings[ Legacy_Panel_Widgets::SETTINGS_KEY ] = Legacy_Panel_Widgets::build_items( $definitions, $this->get_favorite_widget_ids() );
		}

		return $settings;
	}

	/**
	 * Only site widgets can be favorited; code definitions are not.
	 * Empty while the registry is being built, since reading it then would re-enter the build.
	 */
	private function get_favoritable_widget_ids(): array {
		if ( $this->is_building_registry ) {
			return [];
		}

		return array_keys( array_filter(
			$this->get_registry()->all(),
			fn ( array $definition ) => Widget_Definition::SOURCE_SITE === $definition['source']
		) );
	}

	private function get_favorite_widget_ids(): array {
		$favorites = Plugin::$instance->modules_manager->get_modules( 'favorites' );

		return $favorites ? $favorites->get( 'widgets' ) : [];
	}

	/**
	 * Archived, in-progress and non-insertable definitions stay registered, so existing copies keep their panel and
	 * locks; the flags only hide them from new drops.
	 */
	private function get_editor_definitions(): array {
		$keys = array_flip( array_merge( self::EDITOR_DEFINITION_KEYS, [ Widgets_Definitions_Registry::ARCHIVED_KEY ] ) );

		return array_map(
			fn ( array $definition ) => array_merge(
				array_intersect_key( Repeaters::with_prototypes( $definition ), $keys ),
				$this->build_editor_keywords( $definition ),
				[
					self::EDITOR_WIDGET_STYLES_KEY => $this->build_editor_widget_styles( $definition ),
					self::INSERTABLE_KEY => self::can_insert( $definition ),
					self::PARTS_EDITABLE_KEY => self::can_edit_parts( $definition ),
					self::HAS_FRONTEND_HANDLERS_KEY => $this->has_frontend_handlers( $definition ),
					Widgets_Definitions_Registry::STAGE_KEY => Widgets_Definitions_Registry::get_stage( $definition ),
				]
			),
			$this->get_registry()->all()
		);
	}

	/**
	 * The source check keeps out a site definition that reuses a native widget id.
	 */
	private function has_frontend_handlers( array $definition ): bool {
		return Widget_Definition::SOURCE_CODE === $definition['source']
			&& $this->get_native_widgets()->has_frontend_handlers( $definition['id'] );
	}

	private function build_editor_keywords( array $definition ): array {
		$keywords = $this->get_native_widgets()->get_keywords( $definition['id'] );

		return empty( $keywords ) ? [] : [ self::EDITOR_KEYWORDS_KEY => $keywords ];
	}

	/**
	 * The editor renders and lists the same widget styles as the frontend, by reading them instead of rebuilding them.
	 */
	private function build_editor_widget_styles( array $definition ): array {
		return [
			'styles' => Widget_Style_Definitions::build( $definition ),
			'classes' => Widget_Style_Class_Map::build( $definition ),
		];
	}
}
