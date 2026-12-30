<?php
namespace Elementor\Modules\Components;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Plugin;
use Elementor\Modules\AtomicWidgets\PropsResolver\Transformers_Registry;
use Elementor\Modules\Components\Styles\Component_Styles;
use Elementor\Modules\Components\Documents\Component as Component_Document;
use Elementor\Modules\Components\Component_Lock_Manager;
use Elementor\Modules\Components\ImportExportCustomization\Import_Export_Customization;
use Elementor\Modules\Components\PropTypes\Component_Instance_Prop_Type;
use Elementor\Modules\Components\Transformers\Component_Instance_Transformer;
use Elementor\Modules\Components\PropTypes\Overridable_Prop_Type;
use Elementor\Modules\Components\Transformers\Overridable_Transformer;
use Elementor\Core\Base\Document;
use Elementor\Modules\Components\PropTypes\Override_Prop_Type;
use Elementor\Modules\Components\Transformers\Override_Transformer;
use Elementor\Modules\Components\Utils\Remap_Component_Instance_Ids;
use Elementor\Modules\Components\Utils\Strip_Component_Instances;
use Elementor\Modules\Components\Variants\Component_Variant_Class_Collector;
use Elementor\Modules\Components\Widgets\Component_Instance;
use Elementor\Modules\Components\Schema\Overridable_LLM_Filter;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {
	const EXPERIMENT_NAME = AtomicWidgetsModule::EXPERIMENT_NAME;
	const EXPERIMENT_VARIANTS_NAME = 'e_component_variants';
	const PACKAGES        = [ 'editor-components' ];
	const PRO_COMPONENTS_PACKAGE = 'editor-components-extended';

	/**
	 * Local kill switch for components import/export. Keep it enabled for local export
	 * testing while the dedicated import runner is still incomplete.
	 *
	 * Not an experiment on purpose: experiments are serialized into exported kits by
	 * `Site_Settings::export_experiments()` and rehydrated on import, so a hidden experiment
	 * here would let a source-site override silently turn the guard off on every destination site.
	 *
	 * Remove this constant, `is_import_export_supported()` and every `! is_import_export_supported()`
	 * branch once components are a first-class part of import/export.
	 *
	 * @todo Remove in 4.8.0
	 * @deprecated 4.8.0
	 */
	const IS_IMPORT_EXPORT_SUPPORTED = true;

	/**
	 * Variants meta must be persisted before `Global_Classes_Relations::on_document_save()`
	 * (default priority 10) reads it via the `extract_class_ids_from_post` filter.
	 */
	const SAVE_VARIANTS_PRIORITY = 9;

	public function get_name() {
		return 'components';
	}

	public function __construct() {
		parent::__construct();

		if ( ! self::is_experiment_active() ) {
			return;
		}

		$this->register_variants_experiment();

		$this->register_component_post_type();
		( new Import_Export_Customization() )->register_hooks();

		add_filter( 'elementor/editor/v2/packages', fn ( $packages ) => $this->add_packages( $packages ) );
		add_filter( 'elementor-pro/editor/v2/packages', fn ( $packages ) => $this->remove_pro_components_package( $packages ) );
		add_filter( 'elementor/atomic-widgets/props-schema', fn ( $schema ) => $this->modify_props_schema( $schema ) );
		add_action( 'elementor/documents/register', fn ( $documents_manager ) => $this->register_document_type( $documents_manager ) );
		add_action( 'elementor/document/before_save', fn( Document $document, array $data ) => $this->validate_circular_dependencies( $document, $data ), 10, 2 );
		add_action( 'elementor/document/after_save', fn( Document $document, array $data ) => $this->set_component_overridable_props( $document, $data ), 10, 2 );

		if ( self::is_variants_experiment_active() ) {
			add_action( 'elementor/document/after_save', fn( Document $document, array $data ) => $this->set_component_variants( $document, $data ), self::SAVE_VARIANTS_PRIORITY, 2 );
			add_filter(
				'elementor/global_classes/extract_class_ids_from_post',
				fn( array $ids, $post_id ) => $this->add_variant_class_ids( $ids, $post_id ),
				10,
				2
			);
		}

		add_filter( 'elementor/global_classes/additional_post_types', fn( $post_types ) => array_merge( $post_types, [ Component_Document::TYPE ] ) );
		add_filter( 'elementor/utils/find_element_recursive/inner_elements', fn( array $inner_elements, array $element_data ) => $this->get_inner_elements_for_search( $inner_elements, $element_data ), 10, 2 );
		add_filter( 'elementor/atomic-widgets/nesting-guard/component-elements', fn( $resolved, array $element_data ) => $this->resolve_component_elements_for_nesting_guard( $resolved, $element_data ), 10, 2 );

		add_action( 'elementor/atomic-widgets/settings/transformers/register', fn ( $transformers ) => $this->register_settings_transformers( $transformers ) );
		add_action( 'elementor/document/after_migrate', fn( Document $document, array $data ) => $this->after_component_migrate( $document, $data ), 10, 2 );

		add_filter(
			'elementor/atomic-widgets/llm-json-schema',
			fn( array $schema ) => ( new Overridable_LLM_Filter() )->apply( $schema )
		);

		( Component_Lock_Manager::get_instance()->register_hooks() );
		( new Component_Styles() )->register_hooks();
		( new Components_REST_API() )->register_hooks();
	}

	public static function is_experiment_active() {
		return Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME );
	}

	public static function is_variants_experiment_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( self::EXPERIMENT_VARIANTS_NAME );
	}

	public static function is_import_export_supported(): bool {
		return self::IS_IMPORT_EXPORT_SUPPORTED;
	}

	/**
	 * Single entry point for import runners to normalize the elements tree of an imported
	 * document with respect to component instances. When components round-trip is enabled
	 * (flag on) it rewrites source-site component ids (and override `schema_source` ids) to their
	 * destination-site equivalents and strips instances whose component was not imported;
	 * when disabled (flag off) it strips any `e-component` widget that survived from a
	 * legacy zip so the destination editor never opens a document with dangling instances.
	 *
	 * The map must hold component ids only: the generic post ids map also holds pages and
	 * templates, so an unmapped source component id could match one of them by accident.
	 *
	 * Kept as a static helper on the module so both `import-export-customization` and legacy
	 * `import-export` import paths stay in sync when `IS_IMPORT_EXPORT_SUPPORTED` flips.
	 */
	public static function prepare_imported_elements( array $elements, array $component_ids_map ): array {
		if ( ! self::is_import_export_supported() ) {
			return Strip_Component_Instances::apply( $elements );
		}

		$elements = Remap_Component_Instance_Ids::apply( $elements, $component_ids_map );

		return Strip_Component_Instances::apply( $elements, array_map( 'intval', array_values( $component_ids_map ) ) );
	}

	/**
	 * Components are owned by the dedicated `components` runners and should never be
	 * handled by the generic `elementor-content` runners.
	 */
	public static function excluded_import_export_post_types(): array {
		return [ Component_Document::TYPE ];
	}

	/**
	 * Dev-only gate that keeps per-instance Component Variants off trunk while the feature ships
	 * across several tickets. Hidden experiments cannot declare dependencies on other experiments,
	 * so activation is checked manually in the constructor after the parent atomic-elements gate.
	 */
	private function register_variants_experiment() {
		Plugin::$instance->experiments->add_feature( [
			'name' => self::EXPERIMENT_VARIANTS_NAME,
			'title' => esc_html__( 'Component Variants', 'elementor' ),
			'description' => esc_html__( 'Enable per-instance class variants on components.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		] );
	}

	public function get_widgets() {
		return [
			'Component_Instance',
		];
	}

	private function add_packages( $packages ) {
		return array_merge( $packages, self::PACKAGES );
	}

	private function remove_pro_components_package( $packages ) {
		if ( ! is_array( $packages ) ) {
			return $packages;
		}

		return array_values( array_filter(
			$packages,
			static fn( $package ) => self::PRO_COMPONENTS_PACKAGE !== $package
		) );
	}

	private function modify_props_schema( array $schema ) {
		return Overridable_Schema_Extender::make()->get_extended_schema( $schema );
	}

	private function register_component_post_type() {
		register_post_type( Component_Document::TYPE, [
			'label'    => Component_Document::get_title(),
			'labels'   => Component_Document::get_labels(),
			'public'   => false,
			'supports' => Component_Document::get_supported_features(),
		] );
	}

	private function register_document_type( $documents_manager ) {
		$documents_manager->register_document_type(
			Component_Document::TYPE,
			Component_Document::get_class_full_name()
		);
	}

	private function validate_circular_dependencies( Document $document, array $data ) {
		if ( ! $document instanceof Component_Document ) {
			return;
		}

		if ( ! isset( $data['elements'] ) ) {
			return;
		}

		$component_id = $document->get_main_id();
		$elements = $data['elements'];

		$result = Circular_Dependency_Validator::make()->validate( $component_id, $elements );

		if ( ! $result['success'] ) {
			throw new \Exception( esc_html__( "Can't add this component - components that contain each other can't be nested.", 'elementor' ) );
		}
	}

	private function set_component_overridable_props( Document $document, array $data ) {
		if ( ! isset( $data['settings'] ) ) {
			return;
		}
		if ( ( ! $document instanceof Component_Document ) ||
			( ! isset( $data['settings']['overridable_props'] ) )
		) {
			return;
		}

		/* @var Component_Document $document */
		$result = $document->update_overridable_props( $data['settings']['overridable_props'] );

		if ( ! $result->is_valid() ) {
			throw new \Exception( esc_html( 'Settings validation failed for component overridable props: ' . $result->errors()->to_string() ) );
		}
	}

	private function set_component_variants( Document $document, array $data ) {
		if ( ! isset( $data['settings'] ) ) {
			return;
		}
		if ( ( ! $document instanceof Component_Document ) ||
			( ! isset( $data['settings']['variants'] ) )
		) {
			return;
		}

		/* @var Component_Document $document */
		$result = $document->update_variants( $data['settings']['variants'] );

		if ( ! $result->is_valid() ) {
			throw new \Exception( esc_html( 'Settings validation failed for component variants: ' . $result->errors()->to_string() ) );
		}
	}

	private function add_variant_class_ids( array $ids, $post_id ): array {
		$document = Plugin::$instance->documents->get( (int) $post_id );

		if ( ! $document instanceof Component_Document ) {
			return $ids;
		}

		return array_merge( $ids, Component_Variant_Class_Collector::collect( $document->get_variants() ) );
	}

	private function register_settings_transformers( Transformers_Registry $transformers ) {
		$transformers->register( Component_Instance_Prop_Type::get_key(), new Component_Instance_Transformer() );
		$transformers->register( Overridable_Prop_Type::get_key(), new Overridable_Transformer() );
		$transformers->register( Override_Prop_Type::get_key(), new Override_Transformer() );
	}

	private function after_component_migrate( Document $document, array $data ) {
		if ( ! $document instanceof Component_Document ) {
			return;
		}

		$document->align_overridable_props_with_elements();
	}

	private function get_inner_elements_for_search( array $inner_elements, array $element_data ): array {
		if ( ! $this->is_component_instance( $element_data ) ) {
			return $inner_elements;
		}

		$element_instance = Plugin::$instance->elements_manager->create_element_instance( $element_data );

		if ( ! $element_instance instanceof Component_Instance ) {
			return [];
		}

		return $element_instance->get_inner_elements_data_for_search();
	}

	private function resolve_component_elements_for_nesting_guard( $resolved, array $element_data ) {
		if ( null !== $resolved || ! Component_Instance_Prop_Type::is_instance_element( $element_data ) ) {
			return $resolved;
		}

		$component_id = Component_Instance_Prop_Type::extract_component_id( $element_data['settings'] ?? [] );

		if ( empty( $component_id ) ) {
			return null;
		}

		$component = Components_Repository::make()->get( (int) $component_id );

		if ( ! $component ) {
			return null;
		}

		return [
			'id' => (int) $component_id,
			'elements' => $component->get_elements_data(),
		];
	}

	private function is_component_instance( array $element_data ): bool {
		return isset( $element_data['elType'], $element_data['widgetType'] )
			&& 'widget' === $element_data['elType']
			&& Component_Instance::get_element_type() === $element_data['widgetType'];
	}
}
