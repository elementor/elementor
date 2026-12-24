<?php

namespace Elementor\Modules\Interactions;

use Elementor\Core\Base\Module as BaseModule;
use Elementor\Core\Base\Document;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Module as AtomicWidgetsModule;
use Elementor\Modules\AtomicWidgets\PlainResolvers\Plain_Resolvers_Registry;
use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Interactions\PlainResolvers\Code_Effect_Param_Plain_Resolver;
use Elementor\Modules\Interactions\Props\Code_Effect_Param_Prop_Type;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Module extends BaseModule {
	const EXPERIMENT_NAME = AtomicWidgetsModule::EXPERIMENT_NAME;
	const CODE_INTERACTIONS_EXPERIMENT_NAME = 'e_code_interactions';
	const MODULE_NAME = 'e-interactions';

	const HANDLE_MOTION_JS            = 'motion-js';
	const HANDLE_SHARED_UTILS         = 'elementor-interactions-shared-utils';
	const HANDLE_FRONTEND             = 'elementor-interactions';
	const HANDLE_EDITOR               = 'elementor-editor-interactions';
	const JS_CONFIG_OBJECT            = 'ElementorInteractionsConfig';
	const SCRIPT_ID_INTERACTIONS_DATA = 'elementor-interactions-data';
	const SCRIPT_ID_INTERACTIONS_CONFIG = 'elementor-interactions-config';
	/**
	 * Code effects returned by this filter are kept on page saves by users who can't author code, so add only code
	 * the site already runs. A non-array return falls back to the document's stored code effects.
	 */
	const TRUSTED_CODE_EFFECTS_FILTER = 'elementor/interactions/trusted-code-effects';

	public function get_name() {
		return self::MODULE_NAME;
	}

	private $preset_animations;

	private function get_presets() {
		if ( ! $this->preset_animations ) {
			$this->preset_animations = new Presets();
		}

		return $this->preset_animations;
	}

	private $frontend_handler;

	private function get_frontend_handler() {
		if ( ! $this->frontend_handler ) {
			$this->frontend_handler = new Interactions_Frontend_Handler( fn () => $this->get_config() );
		}

		return $this->frontend_handler;
	}

	public function is_experiment_active() {
		return Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME );
	}

	public static function is_code_interactions_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( AtomicWidgetsModule::EXPERIMENT_NAME )
			&& Plugin::$instance->experiments->is_feature_active( self::CODE_INTERACTIONS_EXPERIMENT_NAME );
	}

	public static function get_code_interactions_experiment_data(): array {
		return [
			'name' => self::CODE_INTERACTIONS_EXPERIMENT_NAME,
			'title' => esc_html__( 'Code Interactions', 'elementor' ),
			'description' => esc_html__( 'Enable code-based interactions.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_INACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		];
	}

	public function __construct() {
		parent::__construct();

		if ( ! $this->is_experiment_active() ) {
			return;
		}

		Plugin::$instance->experiments->add_feature( self::get_code_interactions_experiment_data() );

		$this->register_hooks();
	}

	private function register_hooks() {
		add_action( 'elementor/frontend/after_register_scripts', fn () => $this->register_frontend_scripts() );
		add_action( 'elementor/preview/enqueue_scripts', fn () => $this->enqueue_preview_scripts() );

		add_action( 'elementor/editor/before_enqueue_scripts', fn () => $this->enqueue_editor_scripts() );
		add_action( 'elementor/editor/after_enqueue_scripts', fn () => $this->enqueue_editor_scripts() );

		add_action(
			'elementor/atomic-widgets/settings-resolvers/register',
			fn ( Plain_Resolvers_Registry $registry ) => $registry->register( Code_Effect_Param_Prop_Type::get_key(), new Code_Effect_Param_Plain_Resolver() )
		);

		add_action( 'init', [ Code_Effect_Source_Store::class, 'register_post_type' ] );
		( new Code_Effect_Source_Rest_API() )->register_hooks();

		add_filter( 'elementor/document/save/data', [ $this, 'handle_interactions' ], 10, 2 );
		add_filter( 'elementor/document/save_elements', [ $this, 'wrap_validated_save_elements' ], 10, 2 );
		add_action( 'elementor/document/after_save', [ $this, 'handle_interactions_cache' ], 10, 2 );

		// Collect interactions from documents before they render (header, footer, post content)
		add_filter( 'elementor/frontend/builder_content_data', [
			$this->get_frontend_handler(),
			'collect_document_interactions',
		], 10, 2 );

		// Output centralized interaction data in footer
		add_action( 'wp_footer', [ $this->get_frontend_handler(), 'print_interactions_data' ], 1 );
	}

	/**
	 * Sanitize and validate data before saving the document.
	 *
	 * @throws \Exception When validation fails.
	 * @return array
	 */
	public function handle_interactions( $data, $document ) {
		$validation = new Validation( self::get_trusted_code_effects( $data, $document ) );
		$document_after_sanitization = $validation->sanitize( $data );

		$validation->validate();

		Validated_Save::mark( $document->get_id() );

		$parser = new Parser( $document->get_main_id() );
		$data_with_ids = $parser->assign_interaction_ids( $document_after_sanitization );

		if ( isset( $data_with_ids['elements'] ) ) {
			$data_with_ids['elements'] = Code_Effect_Code_Refs::store_in_elements( $data_with_ids['elements'] );
		}

		return $data_with_ids;
	}

	public function wrap_validated_save_elements( callable $save_elements, Document $document ): callable {
		return fn() => Validated_Save::run_if_marked( $document->get_id(), $save_elements );
	}

	/**
	 * A save that isn't authoring code keeps only code effects whose code matches one of these: the document's
	 * stored ones, plus what a filter adds from other trusted sources (code the site already runs).
	 */
	public static function get_trusted_code_effects( array $data, ?Document $document = null ): array {
		$stored = $document instanceof Document ? Stored_Code_Effects::collect( $document ) : [];
		$trusted = apply_filters( self::TRUSTED_CODE_EFFECTS_FILTER, $stored, $data, $document );

		return is_array( $trusted ) ? $trusted : $stored;
	}

	public function handle_interactions_cache( Document $document, $data ) {
		$postmeta = new Interactions_Postmeta();
		$postmeta->process_content( $document->get_main_id(), $data );
	}

	public function get_config() {
		return [
			'constants' => $this->get_presets()->defaults(),
			'breakpoints' => $this->get_active_breakpoints(),
			'codeInteractionsEnabled' => self::is_code_interactions_active(),
			'eventTriggerSupported' => true,
		];
	}

	public function get_preview_config( ?int $post_id = null ): array {
		$config = $this->get_config();
		$is_trusted = $this->is_preview_post_trusted( $post_id );

		$config['codeInteractionsEnabled'] = $config['codeInteractionsEnabled'] && $is_trusted;
		$config['eventTriggerSupported'] = $config['eventTriggerSupported'] && $is_trusted;
		$config['codeEffectsTrusted'] = $is_trusted;

		return $config;
	}

	public function is_preview_post_trusted( ?int $post_id = null ): bool {
		$resolved_post_id = $post_id ?? $this->get_preview_post_id();

		if ( $resolved_post_id <= 0 ) {
			return false;
		}

		return Custom_Attributes_Trust::is_post_trusted( $resolved_post_id );
	}

	private function get_preview_post_id(): int {
		$post_id = (int) Plugin::$instance->preview->get_post_id();

		if ( $post_id > 0 ) {
			return $post_id;
		}

		$document = Plugin::$instance->documents->get_current();

		if ( $document instanceof Document ) {
			return (int) $document->get_main_id();
		}

		return (int) get_the_ID();
	}

	private function get_active_breakpoints() {
		$breakpoints_config = Plugin::$instance->breakpoints->get_breakpoints_config();
		$active_breakpoints = Plugin::$instance->breakpoints->get_active_breakpoints();

		$breakpoints = [];

		foreach ( array_keys( $active_breakpoints ) as $breakpoint_label ) {
			$breakpoints[ $breakpoint_label ] = $breakpoints_config[ $breakpoint_label ];
		}

		return $breakpoints;
	}

	private function register_frontend_scripts() {
		Motion_Build::register_script();

		wp_register_script(
			self::HANDLE_SHARED_UTILS,
			$this->get_js_assets_url( 'interactions-shared-utils' ),
			[ self::HANDLE_MOTION_JS ],
			'1.0.0',
			true
		);

		wp_register_script(
			self::HANDLE_FRONTEND,
			$this->get_js_assets_url( 'interactions' ),
			[ self::HANDLE_MOTION_JS, self::HANDLE_SHARED_UTILS ],
			'1.0.0',
			true
		);

		wp_register_script(
			self::HANDLE_EDITOR,
			$this->get_js_assets_url( 'editor-interactions' ),
			[ self::HANDLE_MOTION_JS, self::HANDLE_SHARED_UTILS ],
			'1.0.0',
			true
		);
	}

	public function enqueue_editor_scripts() {
		wp_add_inline_script(
			'elementor-common',
			'window.' . self::JS_CONFIG_OBJECT . ' = ' . wp_json_encode( $this->get_config() ) . ';',
			'before'
		);
	}

	public function enqueue_preview_scripts() {
		wp_enqueue_script( self::HANDLE_SHARED_UTILS );
		// The preview cannot know which interactions the user will add, so it always loads the full build
		Motion_Build::require_build( Motion_Build::for_preview() );
		// Ensure motion-js and editor-interactions handler are available in preview iframe
		wp_enqueue_script( self::HANDLE_MOTION_JS );
		wp_enqueue_script( self::HANDLE_EDITOR );

		wp_localize_script(
			self::HANDLE_EDITOR,
			self::JS_CONFIG_OBJECT,
			$this->get_preview_config()
		);
	}
}
