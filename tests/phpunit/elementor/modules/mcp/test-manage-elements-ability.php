<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Core\Base\Document;
use Elementor\Core\Documents_Manager;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Elements_Manager;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Tags_Editor_Config;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Tags_Module;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Form\Atomic_Form_Promotion;
use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\ClosedStructure\Closed_Structure;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Native_Widgets;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Mcp\Widget_Instance_Expander;
use Elementor\Modules\GlobalClasses\Global_Class_Post;
use Elementor\Modules\GlobalClasses\Global_Class_Post_Type;
use Elementor\Modules\GlobalClasses\Global_Classes_Labels;
use Elementor\Modules\GlobalClasses\Global_Classes_Order;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Widget_Map_Registry;
use Elementor\Modules\Mcp\Abilities\Build_Composition_Ability;
use Elementor\Modules\Mcp\Abilities\Get_Structure_Ability;
use Elementor\Modules\Mcp\Abilities\Manage_Elements_Ability;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widgets_Registry_Factory;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Settings_Widget_Fixture;
use Elementor\Widgets_Manager;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/fixtures/fake-v3-widget.php';
require_once __DIR__ . '/../composite-widgets/fixtures/closed-structure-factory.php';
require_once __DIR__ . '/../composite-widgets/fixtures/composite-widgets-registry-factory.php';
require_once __DIR__ . '/../composite-widgets/fixtures/settings-widget-fixture.php';
/**
 * @group Elementor\Modules\Mcp
 */
class Test_Manage_Elements_Ability extends Elementor_Test_Base {
	const LICENSE_FILTER = 'elementor/atomic_widgets/editor_data/element_styles';

	private Documents_Manager $original_documents;
	private Widgets_Manager $original_widgets_manager;
	private Elements_Manager $original_elements_manager;

	private bool $registered_form_element = false;

	public function setUp(): void {
		parent::setUp();

		global $wp_scripts, $wp_styles;
		$wp_scripts = new \WP_Scripts();
		$wp_styles = new \WP_Styles();

		$this->original_documents = Plugin::$instance->documents;
		$this->original_widgets_manager = Plugin::$instance->widgets_manager;
		$this->original_elements_manager = Plugin::$instance->elements_manager;
	}

	public function tearDown(): void {
		if ( $this->registered_form_element ) {
			Plugin::$instance->elements_manager->unregister_element_type( Atomic_Form_Promotion::get_type() );
			$this->registered_form_element = false;
		}

		remove_all_filters( 'elementor/atomic-widgets/menu/submenu/is_locked' );
		V3_Widget_Map_Registry::reset_instance();
		Plugin::$instance->documents = $this->original_documents;
		Plugin::$instance->widgets_manager = $this->original_widgets_manager;
		Plugin::$instance->elements_manager = $this->original_elements_manager;

		global $wp_scripts, $wp_styles;
		$wp_scripts = new \WP_Scripts();
		$wp_styles = new \WP_Styles();

		parent::tearDown();
	}

	public function test_execute__missing_post_id_returns_bad_request() {
		$this->act_as_admin();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'x' ],
			],
		] );

		$this->assertWPError( $result );
		$this->assertSame( 'invalid_input', $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
	}

	public function test_execute__missing_operations_returns_bad_request() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
		] );

		$this->assertWPError( $result );
		$this->assertSame( 'invalid_input', $result->get_error_code() );
	}

	public function test_execute__empty_operations_returns_bad_request() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [],
		] );

		$this->assertWPError( $result );
		$this->assertSame( 'invalid_input', $result->get_error_code() );
	}

	public function test_execute__batch_size_exceeded() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$operations = array_fill( 0, Manage_Elements_Ability::MAX_BATCH_SIZE + 1, [
			'action' => 'delete',
			'element_id' => 'x',
		] );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => $operations,
		] );

		$this->assertWPError( $result );
		$this->assertSame( 'batch_size_exceeded', $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
	}

	public function test_execute__forbidden_user_returns_403_before_touching_ops() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		wp_set_current_user( $this->factory()->user->create( [ 'role' => 'subscriber' ] ) );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'x' ],
			],
		] );

		$this->assertWPError( $result );
		$this->assertSame( 'elementor_forbidden', $result->get_error_code() );
		$this->assertSame( \WP_Http::FORBIDDEN, $result->get_error_data()['status'] );
	}

	public function test_execute__denied_when_role_is_excluded_from_elementor() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		update_option( 'elementor_exclude_user_roles', [ 'editor' ] );
		$this->act_as_editor();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'x' ],
			],
		] );

		delete_option( 'elementor_exclude_user_roles' );

		$this->assertWPError( $result );
		$this->assertSame( 'elementor_forbidden', $result->get_error_code() );
		$this->assertSame( \WP_Http::FORBIDDEN, $result->get_error_data()['status'] );
	}

	public function test_execute__unknown_action_returns_per_op_error() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'noop', 'element_id' => 'anything' ],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'error', $result['results'][0]['status'] );
		$this->assertSame( 'invalid_input', $result['results'][0]['code'] );
	}

	public function test_execute__unknown_element_returns_per_op_not_found() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'ghost' ],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_not_found', $result['results'][0]['code'] );
	}

	public function test_delete__removes_element_from_document() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$root_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $root_id ],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$this->assertSame( $root_id, $result['results'][0]['element_id'] );
		$this->assertNotEmpty( $result['version'] );
		$this->assertArrayHasKey( 'edit_url', $result );
		$this->assertNotEmpty( $result['edit_url'] );
		$this->assertArrayNotHasKey( 'preview_url', $result );
		$this->assertStringNotContainsString( 'preview=true', $result['llm_instructions'] ?? '' );
		$this->assertNull( $this->find_element_in_document( $post_id, $root_id ) );
	}

	public function test_duplicate__clones_element_after_source_with_new_ids() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $container_id, $heading_id ] = $this->given_container_with_heading( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'duplicate', 'element_id' => $container_id ],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertCount( 2, $elements );
		$this->assertSame( $container_id, $elements[0]['id'] );
		$this->assertNotSame( $container_id, $elements[1]['id'] );
		$this->assertNotSame( $heading_id, $elements[1]['elements'][0]['id'] ?? null );
	}

	public function test_duplicate__gives_copy_its_own_local_style_and_returns_copy_id() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );
		$style_result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'update', 'element_id' => $heading_id, 'style' => 'color: #ff0000;' ],
			],
		] );
		$this->assertOkOperation( $style_result, 0 );
		$original_before = $this->find_element_in_document( $post_id, $heading_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'duplicate', 'element_id' => $heading_id ],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( $heading_id, $result['results'][0]['element_id'] );

		$copy_id = $result['results'][0]['new_element_id'];
		$copy = $this->find_element_in_document( $post_id, $copy_id );
		$original_after = $this->find_element_in_document( $post_id, $heading_id );
		$copy_style_ids = array_keys( $copy['styles'] );

		$this->assertNotSame( $heading_id, $copy_id );
		$this->assertSame( $original_before['styles'], $original_after['styles'] );
		$this->assertEmpty( array_intersect( array_keys( $original_after['styles'] ), $copy_style_ids ) );
		$this->assertSame( $copy_style_ids, $copy['settings']['classes']['value'] );
	}

	public function test_duplicate__gives_styled_child_of_copied_container_its_own_local_style() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $container_id, $heading_id ] = $this->given_container_with_heading( $post_id );
		$style_result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'update', 'element_id' => $heading_id, 'style' => 'color: #ff0000;' ],
			],
		] );
		$this->assertOkOperation( $style_result, 0 );
		$original_child_before = $this->find_element_in_document( $post_id, $heading_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'duplicate', 'element_id' => $container_id ],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );

		$copy = $this->find_element_in_document( $post_id, $result['results'][0]['new_element_id'] );
		$copied_child = $copy['elements'][0];
		$original_child_after = $this->find_element_in_document( $post_id, $heading_id );
		$copied_child_style_ids = array_keys( $copied_child['styles'] );

		$this->assertNotEmpty( $copied_child_style_ids );
		$this->assertSame( $original_child_before['styles'], $original_child_after['styles'] );
		$this->assertEmpty( array_intersect( array_keys( $original_child_after['styles'] ), $copied_child_style_ids ) );
		$this->assertSame( $copied_child_style_ids, $copied_child['settings']['classes']['value'] );
	}

	public function test_move__reparents_element_to_document_root_at_index() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ , $inner_id ] = $this->given_nested_containers( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'move',
					'element_id' => $inner_id,
					'new_parent_id' => 'document',
					'index' => 0,
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertSame( $inner_id, $elements[0]['id'] );
		$this->assertEmpty( $elements[1]['elements'] ?? [] );
	}

	public function test_move__rejects_reparenting_widget_to_document_root() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $container_id, $heading_id ] = $this->given_container_with_heading( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'move',
					'element_id' => $heading_id,
					'new_parent_id' => 'document',
					'index' => 0,
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_invalid_parent', $result['results'][0]['code'] );

		$container = $this->find_element_in_document( $post_id, $container_id );
		$this->assertSame( $heading_id, $container['elements'][0]['id'] ?? null );
	}

	public function test_move__missing_new_parent_id_returns_per_op_error() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'move', 'element_id' => $heading_id ],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'invalid_input', $result['results'][0]['code'] );
	}

	public function test_update__merges_partial_settings_into_existing_element() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => 'New Title',
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node );
		$this->assertSame( 'New Title', $node['settings']['title']['value'] );
	}

	public function test_update__skips_unknown_prop_with_warning() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [ 'nonexistent_prop' => 'x' ],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$warnings = $result['results'][0]['warnings'] ?? [];
		$this->assertNotEmpty( $warnings );
		$this->assertStringContainsString( 'nonexistent_prop', $warnings[0] );
		$this->assertStringContainsString( 'skipped', $warnings[0] );
	}

	public function test_update__unknown_css_property_applies_without_error() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => 'background: url(https://example.com/x.png) center/cover no-repeat;',
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
	}

	public function test_update__applies_style_and_attaches_global_class_by_label() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );
		$class_id = $this->given_kit_global_class( 'hero-heading', '#111111' );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
				'style' => 'font-size: 2rem;',
				'classes' => [ 'hero-heading' ],
			],
		],
	] );

	$this->assertOkOperation( $result, 0 );

	$node = $this->find_element_in_document( $post_id, $heading_id );
	$this->assertNotNull( $node );

		$class_values = $node['settings']['classes']['value'] ?? [];
		$this->assertContains( $class_id, $class_values );
		$this->assertNotEmpty( $node['styles'] ?? [] );
	}

	public function test_update__empty_classes_removes_globals_and_keeps_local_style() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );
		$class_id = $this->given_kit_global_class( 'hero-heading', '#111111' );

		$attach = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
			'action' => 'update',
				'element_id' => $heading_id,
				'style' => 'font-size: 2rem;',
				'classes' => [ 'hero-heading' ],
			],
		],
	] );

	$this->assertOkOperation( $attach, 0 );

		$node_before = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node_before );
		$class_values_before = $node_before['settings']['classes']['value'] ?? [];
		$this->assertContains( $class_id, $class_values_before );
		$local_ids = array_values( array_filter( $class_values_before, static fn( $id ) => is_string( $id ) && str_starts_with( $id, 'e-' ) ) );
		$this->assertCount( 1, $local_ids, 'Expected one local style id from applied style.' );

		$clear = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'classes' => [],
				],
			],
		] );

		$this->assertOkOperation( $clear, 0 );

		$node_after = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node_after );
		$class_values_after = $node_after['settings']['classes']['value'] ?? [];
		$this->assertSame( $local_ids, $class_values_after, 'Expected only local style id to remain after clearing classes.' );
	}

	public function test_update__empty_classes_alone_is_a_valid_change() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'classes' => [],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
	}

	public function test_update__null_setting_removes_top_level_key() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$attach = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'link' => [
							'destination' => 'https://example.com',
						],
					],
				],
			],
		] );

		$this->assertOkOperation( $attach, 0 );

		$node_before = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertArrayHasKey( 'link', $node_before['settings'] ?? [] );

		$clear = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'link' => null,
					],
				],
			],
		] );

		$this->assertOkOperation( $clear, 0 );

		$node_after = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node_after );
		$this->assertArrayNotHasKey( 'link', $node_after['settings'] ?? [] );
	}

	public function test_update__null_setting_alone_is_a_valid_change() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'link' => null,
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
	}

	public function test_update__null_setting_on_required_prop_returns_warning() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => null,
						'tag' => 'h99',
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'prop_value_invalid', $result['results'][0]['warning_details'][0]['code'] ?? null );
		$this->assertStringContainsString( 'tag', implode( ' ', $result['results'][0]['warnings'] ?? [] ) );

		$node_after = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertArrayNotHasKey( 'title', $node_after['settings'] ?? [] );
		$this->assertNotSame( 'h99', $node_after['settings']['tag']['value'] ?? null );
	}

	public function test_update__style_kept_as_custom_css_warns_custom_css_fallback() {
		// Arrange.
		$keep_custom_css = fn( $filtered_styles, $original_styles ) => $original_styles;
		add_filter( self::LICENSE_FILTER, $keep_custom_css, 10, 2 );
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = $this->update_heading_style( $post_id, $heading_id, 'color: #ff0000; white-space: nowrap;' );
		remove_filter( self::LICENSE_FILTER, $keep_custom_css );

		// Assert.
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( [ 'custom_css_fallback' ], array_column( $result['results'][0]['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( 'white-space: nowrap', $result['results'][0]['warnings'][0] ?? '' );
	}

	public function test_update__style_dropped_without_custom_css_warns_unsupported_css() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = $this->update_heading_style( $post_id, $heading_id, 'color: #ff0000; white-space: nowrap;' );

		// Assert.
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( [ 'unsupported_css' ], array_column( $result['results'][0]['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( 'white-space: nowrap', $result['results'][0]['warnings'][0] ?? '' );
	}

	public function test_update__null_unknown_setting_warns_without_clearing() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'nonexistent_prop' => null,
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$warnings = $result['results'][0]['warnings'] ?? [];
		$this->assertNotEmpty( $warnings );
		$this->assertStringContainsString( 'nonexistent_prop', $warnings[0] );
		$this->assertStringContainsString( 'skipped', $warnings[0] );
	}

	public function test_update__unknown_class_label_returns_warning() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'classes' => [ 'missing-class' ],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$warning = $result['results'][0]['warning_details'][0] ?? [];
		$this->assertSame( 'unknown_global_class', $warning['code'] ?? null );
		$this->assertSame( $heading_id, $warning['config_id'] ?? null );
		$this->assertStringContainsString( 'missing-class', $warning['message'] ?? '' );
	}

	public function test_update__applies_plain_dynamic_title() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$this->given_dynamic_tags( [
			'post-excerpt' => [
				'name' => 'post-excerpt',
				'label' => 'Post Excerpt',
				'group' => 'post',
				'categories' => [ 'text' ],
				'props_schema' => [
					'length' => String_Prop_Type::make()->default( '55' ),
				],
			],
		] );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => [
							'name' => 'post-excerpt',
							'settings' => [ 'length' => '120' ],
						],
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node );
		$this->assertSame( 'dynamic', $node['settings']['title']['$$type'] ?? null );
		$this->assertSame( 'post-excerpt', $node['settings']['title']['value']['name'] ?? null );
		$this->assertSame( '120', $node['settings']['title']['value']['settings']['length']['value'] ?? null );
	}

	public function test_update__invalid_title_shape_returns_warning() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [ 'title' => [ 'content' => 'not-a-valid-escaped-html-shape', 'children' => [] ] ],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'prop_value_invalid', $result['results'][0]['warning_details'][0]['code'] ?? null );
		$this->assertSame( $heading_id, $result['results'][0]['warning_details'][0]['config_id'] ?? null );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotSame(
			[ 'content' => 'not-a-valid-escaped-html-shape', 'children' => [] ],
			$node['settings']['title']['value'] ?? null
		);
	}

	public function test_update__style_merges_into_existing_local_style_from_build_composition() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$build_result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="h1"/></e-flexbox>',
			'parent_id' => 'document',
			'style' => [ 'h1' => 'color: #ff0000;' ],
		] );
		$this->assertIsArray( $build_result, 'build-composition failed: ' . ( is_wp_error( $build_result ) ? $build_result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $build_result['success'] ?? false );
		$section_id = $build_result['root_element_ids'][0];
		$heading_id = $this->find_element_in_document( $post_id, $section_id )['elements'][0]['id'] ?? null;
		$this->assertNotNull( $heading_id );

		$update_result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => 'font-size: 24px;',
				],
			],
		] );
		$this->assertOkOperation( $update_result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotNull( $node );

		$this->assertCount( 1, $node['styles'] ?? [], 'Expected a single local style entry, got: ' . wp_json_encode( array_keys( $node['styles'] ?? [] ) ) );
		$this->assertCount( 1, $node['settings']['classes']['value'] ?? [], 'Expected settings.classes.value to hold a single local style id.' );

		$style = reset( $node['styles'] );
		$desktop_variant = $style['variants'][0] ?? [];
		$this->assertArrayHasKey( 'color', $desktop_variant['props'] ?? [] );
		$this->assertArrayHasKey( 'font-size', $desktop_variant['props'] ?? [] );
	}

	public function test_bulk__multiple_ops_persisted_in_single_save() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $container_id, $heading_id ] = $this->given_container_with_heading( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => 'Bulk Title',
					],
				],
				[
					'action' => 'duplicate',
					'element_id' => $container_id,
				],
				[
					'action' => 'move',
					'element_id' => $container_id,
					'new_parent_id' => 'document',
					'index' => 1,
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'ok', $result['status'] );
		$this->assertCount( 3, $result['results'] );
		foreach ( $result['results'] as $row ) {
			$this->assertSame( 'ok', $row['status'] );
		}
		$this->assertNotEmpty( $result['version'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertCount( 2, $elements );
		$this->assertSame( $container_id, $elements[1]['id'] );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'Bulk Title', $node['settings']['title']['value'] );
	}

	public function test_execute__rejects_v3_update_per_op() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'settings' => [ 'title' => 'x' ],
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_v3_not_supported', $result['results'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertNotNull( $node );
		$this->assertArrayNotHasKey( 'title', $node['settings'] ?? [] );
	}

	public function test_execute__rejects_v3_delete_move_duplicate_per_op() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $v3_id ],
				[ 'action' => 'duplicate', 'element_id' => $v3_id ],
				[ 'action' => 'move', 'element_id' => $v3_id, 'new_parent_id' => 'document', 'index' => 0 ],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		foreach ( $result['results'] as $row ) {
			$this->assertSame( 'error', $row['status'] );
			$this->assertSame( 'elementor_v3_not_supported', $row['code'] );
		}
	}

	public function test_move__allows_moving_v4_element_into_v3_parent() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v4_heading_id = $this->given_heading_on_document( $post_id );
		$v3_container_id = $this->given_v3_container_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'move',
					'element_id' => $v4_heading_id,
					'new_parent_id' => $v3_container_id,
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$v3_container = $this->find_element_in_document( $post_id, $v3_container_id );
		$this->assertNotNull( $v3_container );
		$this->assertSame( $v4_heading_id, $v3_container['elements'][0]['id'] ?? null );
	}

	public function test_bulk__v3_op_fails_but_sibling_v4_op_still_applies() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_heading_on_document( $post_id );
		$v4_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $v3_id ],
				[
					'action' => 'update',
					'element_id' => $v4_id,
					'settings' => [ 'title' => 'Survived' ],
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'partial_error', $result['status'] );
		$this->assertSame( 'elementor_v3_not_supported', $result['results'][0]['code'] );
		$this->assertSame( 'ok', $result['results'][1]['status'] );

		$this->assertNotNull( $this->find_element_in_document( $post_id, $v3_id ) );
		$node = $this->find_element_in_document( $post_id, $v4_id );
		$this->assertSame( 'Survived', $node['settings']['title']['value'] );
	}

	public function test_execute__mapped_v3_classes_write_to_css_classes() {
		$this->act_as_admin();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_widget_on_document( $post_id, 'nav-menu' );
		$this->given_kit_global_class( 'menu-primary', '#111111' );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'classes' => [ 'menu-primary' ],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertSame( 'menu-primary', $node['settings']['_css_classes'] ?? null );
		$this->assertArrayNotHasKey( 'classes', $node['settings'] );
	}

	public function test_execute__mapped_v3_style_falls_back_to_custom_css_when_pro_active() {
		if ( ! \Elementor\Utils::has_pro() ) {
			$this->markTestSkipped( 'Requires Elementor Pro for custom_css bridge.' );
		}

		$this->act_as_admin();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_widget_on_document( $post_id, 'nav-menu' );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'style' => 'filter: blur(2px);',
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertSame( 'selector { filter: blur(2px); }', $node['settings']['custom_css'] ?? null );
		$this->assertArrayNotHasKey( 'styles', $node );
	}

	public function test_execute__mapped_v3_style_warns_when_pro_missing() {
		if ( \Elementor\Utils::has_pro() ) {
			$this->markTestSkipped( 'Applies only when Pro is inactive.' );
		}

		$this->act_as_admin();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_widget_on_document( $post_id, 'nav-menu' );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'style' => 'filter: blur(2px);',
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$warnings = $result['results'][0]['warnings'] ?? [];
		$this->assertNotEmpty( $warnings );
		$this->assertTrue(
			(bool) array_filter(
				$warnings,
				static fn( $warning ) => false !== strpos( (string) $warning, 'Elementor Pro' )
			)
		);

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertArrayNotHasKey( 'custom_css', $node['settings'] );
	}

	public function test_execute__v3_delete_succeeds() {
		$this->act_as_admin();
		$this->given_fake_v3_widget_registered( 'theme-post-content' );
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_widget_on_document( $post_id, 'theme-post-content' );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $v3_id ],
			],
		] );

		$this->assertOkOperation( $result, 0 );
		$this->assertNull( $this->find_element_in_document( $post_id, $v3_id ) );
	}

	public function test_execute__update_persists_multiple_interactions_on_same_element() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'interactions' => [
						[
							'interaction_id' => 'card-scroll',
							'trigger' => 'scrollIn',
							'animation' => [
								'effect' => 'slide',
								'type' => 'in',
								'direction' => 'bottom',
								'timing_config' => [
									'duration' => [ 'size' => 650, 'unit' => 'ms' ],
									'delay' => [ 'size' => 0, 'unit' => 'ms' ],
								],
								'config' => [ 'easing' => 'easeOut' ],
							],
						],
						[
							'interaction_id' => 'card-hover',
							'trigger' => 'hover',
							'animation' => [
								'effect' => 'scale',
								'type' => 'in',
								'timing_config' => [
									'duration' => [ 'size' => 250, 'unit' => 'ms' ],
									'delay' => [ 'size' => 0, 'unit' => 'ms' ],
								],
								'config' => [ 'easing' => 'easeOut' ],
							],
						],
					],
				],
			],
		] );

		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$interactions = $node['interactions'] ?? null;
		if ( is_string( $interactions ) ) {
			$interactions = json_decode( $interactions, true );
		}

		$this->assertIsArray( $interactions );
		$this->assertCount( 2, $interactions['items'] );
		$this->assertSame( 'scrollIn', $interactions['items'][0]['value']['trigger']['value'] );
		$this->assertSame( 'hover', $interactions['items'][1]['value']['trigger']['value'] );
	}

	public function test_execute__update_rejects_interactions_when_experiment_inactive() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = $this->with_interactions_inactive( function () use ( $post_id, $heading_id ) {
			return ( new Manage_Elements_Ability() )->execute( [
				'post_id' => $post_id,
				'operations' => [
					[
						'action' => 'update',
						'element_id' => $heading_id,
						'interactions' => [
							[
								'trigger' => 'scrollIn',
								'action' => [
									'type' => 'play',
								],
							],
						],
					],
				],
			] );
		} );

		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['results'][0]['status'] ?? null );
		$this->assertSame( 'elementor_invalid_interactions', $result['results'][0]['code'] ?? null );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$interactions = $node['interactions'] ?? null;
		if ( is_string( $interactions ) ) {
			$interactions = json_decode( $interactions, true );
		}
		$items = is_array( $interactions ) ? ( $interactions['items'] ?? $interactions ) : $interactions;
		$this->assertTrue( empty( $items ) );
	}

	public function test_execute__update_stores_decorative_editor_setting() {
		// Arrange
		$post_id = $this->create_real_document();
		[ , $inner_id ] = $this->given_nested_containers( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $inner_id, [ 'decorative' => true ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'warning_details', $result['results'][0] );

		$node = $this->find_element_in_document( $post_id, $inner_id );
		$this->assertTrue( $node['editor_settings']['decorative'] );
		$this->assertArrayNotHasKey( 'decorative', $node['settings'] ?? [] );
	}

	public function test_execute__update_skips_non_boolean_decorative_editor_setting_with_warning() {
		// Arrange
		$post_id = $this->create_real_document();
		[ , $inner_id ] = $this->given_nested_containers( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $inner_id, [ 'decorative' => 'yes' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'prop_value_invalid', $result['results'][0]['warning_details'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $inner_id );
		$this->assertArrayNotHasKey( 'decorative', $node['editor_settings'] ?? [] );
	}

	public function test_execute__update_renames_v4_element_through_editor_settings_title() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $heading_id, [ 'name' => 'Hero Title' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'Hero Title', $node['editor_settings']['title'] );
		$this->assertArrayNotHasKey( '_title', $node['settings'] ?? [] );
		$this->assertNotSame( 'Hero Title', $node['settings']['title']['value'] ?? null );
	}

	public function test_execute__update_renames_unsupported_v3_element_through_settings_title() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_heading_on_document( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $v3_id, [ 'name' => 'Legacy Hero' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertSame( 'Legacy Hero', $node['settings']['_title'] );
		$this->assertArrayNotHasKey( 'title', $node['editor_settings'] ?? [] );
	}

	public function test_execute__update_with_settings_and_editor_settings_still_rejects_unsupported_v3_element() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_heading_on_document( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'settings' => [ 'title' => 'Nope' ],
					'editor_settings' => [ 'name' => 'Legacy Hero' ],
				],
			],
		] );

		// Assert
		$this->assertSame( 'elementor_v3_not_supported', $result['results'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertArrayNotHasKey( '_title', $node['settings'] ?? [] );
	}

	public function test_execute__update_clears_name_with_empty_string() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );
		$this->update_editor_settings( $post_id, $heading_id, [ 'name' => 'Hero Title' ] );

		// Act
		$result = $this->update_editor_settings( $post_id, $heading_id, [ 'name' => '' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertArrayNotHasKey( 'title', $node['editor_settings'] ?? [] );
	}

	public function test_execute__update_skips_non_string_name_with_warning() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $heading_id, [ 'name' => 42 ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'prop_value_invalid', $result['results'][0]['warning_details'][0]['code'] );
	}

	public function test_execute__update_warns_on_unsupported_editor_setting_key() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $heading_id, [ 'decorative' => true ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'editor_setting_not_supported', $result['results'][0]['warning_details'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertArrayNotHasKey( 'decorative', $node['editor_settings'] ?? [] );
	}

	public function test_execute__update_points_to_name_when_title_is_sent_in_editor_settings() {
		// Arrange
		$post_id = $this->create_real_document();
		[ $container_id ] = $this->given_container_with_heading( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $container_id, [ 'title' => 'Wrapper' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$warning = $result['results'][0]['warning_details'][0];
		$this->assertSame( 'editor_setting_not_supported', $warning['code'] );
		$this->assertStringContainsString( 'Use "name"', $warning['message'] );
	}

	public function test_execute__update_rejects_prop_sent_in_editor_settings() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = $this->update_editor_settings( $post_id, $heading_id, [ 'title' => 'Visible text' ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'prop_in_editor_settings', $result['results'][0]['warning_details'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'h1', $node['editor_settings']['title'] );
		$this->assertNotSame( 'Visible text', $node['settings']['title']['value'] ?? null );
	}

	public function test_execute__update_warns_when_editor_setting_is_sent_in_settings() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [ 'name' => 'Hero Title' ],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'editor_setting_in_settings', $result['results'][0]['warning_details'][0]['code'] );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'h1', $node['editor_settings']['title'] );
		$this->assertArrayNotHasKey( 'name', $node['settings'] ?? [] );
	}

	public function test_execute__mapped_v3_update_rejects_editor_setting_in_settings_with_hint() {
		// Arrange
		$this->act_as_admin();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$post_id = $this->create_real_document();
		$v3_id = $this->given_v3_widget_on_document( $post_id, 'nav-menu' );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $v3_id,
					'settings' => [ 'name' => 'Main Menu' ],
				],
			],
		] );

		// Assert
		$this->assertSame( 'elementor_invalid_settings', $result['results'][0]['code'] );
		$this->assertStringContainsString( 'send in `editor_settings`', $result['results'][0]['message'] );

		$node = $this->find_element_in_document( $post_id, $v3_id );
		$this->assertArrayNotHasKey( 'name', $node['settings'] ?? [] );
		$this->assertArrayNotHasKey( '_title', $node['settings'] ?? [] );
	}

	public function test_bulk__invalid_interactions_update_still_persists_settings() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => 'Saved',
					],
				],
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => 'Leaked',
					],
					'interactions' => [
						[
							'unknown_field' => 'nope',
						],
					],
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'ok', $result['status'] );
		$this->assertSame( 'ok', $result['results'][0]['status'] );
		$this->assertSame( 'ok', $result['results'][1]['status'] );
		$this->assertSame( 'interaction_invalid', $result['results'][1]['warning_details'][0]['code'] ?? null );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'Leaked', $node['settings']['title']['value'] );
	}

	public function test_bulk__partial_failure_still_saves_valid_ops() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'ghost' ],
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'title' => 'Survived',
					],
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertSame( 'partial_error', $result['status'] );
		$this->assertSame( 'error', $result['results'][0]['status'] );
		$this->assertSame( 'elementor_not_found', $result['results'][0]['code'] );
		$this->assertSame( 'ok', $result['results'][1]['status'] );
		$this->assertNotEmpty( $result['version'] );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertSame( 'Survived', $node['settings']['title']['value'] );
	}

	public function test_update__css_string_creates_desktop_variant_in_local_style() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => 'color: #ff0000;',
				],
			],
		] );

		// Assert.
		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$this->assertNotEmpty( $node['styles'] ?? [] );

		$style = reset( $node['styles'] );
		$this->assertSame( 'local', $style['label'] );
		$this->assertNotEmpty( $style['variants'] );

		$desktop_variant = $style['variants'][0] ?? [];
		$this->assertSame( 'desktop', $desktop_variant['meta']['breakpoint'] ?? null );
		$this->assertArrayHasKey( 'color', $desktop_variant['props'] ?? [] );
	}

	public function test_update__style_apply_mode_replace_wipes_existing_variants() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => 'color: #ff0000; font-size: 2rem;',
				],
			],
		] );

		// Act.
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => '',
					'style_apply_mode' => 'replace',
				],
			],
		] );

		// Assert.
		$this->assertOkOperation( $result, 0 );

		$node = $this->find_element_in_document( $post_id, $heading_id );
		$style = reset( $node['styles'] );
		$this->assertEmpty( $style['variants'] ?? [], 'replace + empty CSS must wipe all variants.' );
	}

	public function test_update__invalid_style_apply_mode_returns_error() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => 'color: red;',
					'style_apply_mode' => 'overwrite',
				],
			],
		] );

		// Assert.
		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'invalid_input', $result['results'][0]['code'] );
	}

	public function test_update__settings_read_from_structure_round_trip_unchanged() {
		// Arrange
		$post_id = $this->create_real_document();
		[ $button_id, $image_id ] = $this->given_linked_button_and_image( $post_id );
		$stored_before = [
			$button_id => $this->find_element_in_document( $post_id, $button_id )['settings'],
			$image_id => $this->find_element_in_document( $post_id, $image_id )['settings'],
		];

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $button_id,
					'settings' => $this->read_settings_from_structure( $post_id, $button_id ),
				],
				[
					'action' => 'update',
					'element_id' => $image_id,
					'settings' => $this->read_settings_from_structure( $post_id, $image_id ),
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertOkOperation( $result, 1 );
		$this->assertArrayNotHasKey( 'warnings', $result['results'][0] );
		$this->assertArrayNotHasKey( 'warnings', $result['results'][1] );
		$this->assertEquals( $stored_before[ $button_id ]['link'], $this->find_element_in_document( $post_id, $button_id )['settings']['link'] );
		$this->assertEquals( $stored_before[ $image_id ]['image'], $this->find_element_in_document( $post_id, $image_id )['settings']['image'] );
	}

	public function test_update__partial_object_prop_warns_about_dropped_stored_sub_keys() {
		// Arrange
		$post_id = $this->create_real_document();
		[ $button_id ] = $this->given_linked_button_and_image( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $button_id,
					'settings' => [
						'link' => [ 'isTargetBlank' => false ],
					],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$details = $result['results'][0]['warning_details'] ?? [];
		$this->assertSame( [ 'prop_subkeys_dropped' ], array_column( $details, 'code' ) );
		$this->assertStringContainsString( 'destination', $details[0]['message'] );
		$this->assertStringContainsString( 'tag', $details[0]['message'] );
		$this->assertArrayNotHasKey( 'destination', $this->find_element_in_document( $post_id, $button_id )['settings']['link']['value'] );
	}

	public function test_update__full_object_prop_replacement_does_not_warn() {
		// Arrange
		$post_id = $this->create_real_document();
		[ $button_id ] = $this->given_linked_button_and_image( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $button_id,
					'settings' => [
						'link' => [
							'destination' => 'https://example.com/other',
							'isTargetBlank' => false,
							'tag' => 'a',
						],
					],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'warnings', $result['results'][0] );
		$this->assertSame(
			'https://example.com/other',
			$this->find_element_in_document( $post_id, $button_id )['settings']['link']['value']['destination']['value']
		);
	}

	public function test_update__unknown_object_prop_keys_return_warning() {
		// Arrange
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'settings' => [
						'link' => [
							'href' => 'https://example.com',
							'target' => '_blank',
							'tag' => 'a',
						],
					],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$details = $result['results'][0]['warning_details'] ?? [];
		$this->assertSame( [ 'prop_keys_dropped' ], array_column( $details, 'code' ) );
		$this->assertStringContainsString( '"link.href", "link.target"', $details[0]['message'] );
	}

	public function test_build_composition__unknown_object_prop_keys_return_warning() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="c1"><e-button configuration-id="b1"/></e-flexbox>',
			'element_config' => [
				'b1' => [
					'text' => 'Go',
					'link' => [
						'href' => 'https://example.com',
						'tag' => 'a',
					],
				],
			],
			'parent_id' => 'document',
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertSame( [ 'prop_keys_dropped' ], array_column( $result['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( '"link.href"', $result['warning_details'][0]['message'] );
	}

	public function test_update__nested_object_prop_keys_return_warning_with_path() {
		// Arrange
		$post_id = $this->create_real_document();
		[ , $image_id ] = $this->given_linked_button_and_image( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $image_id,
					'settings' => [
						'image' => [
							'src' => [
								'url' => 'https://example.com/other.jpg',
								'caption' => 'Not a field',
							],
							'size' => 'full',
						],
					],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$details = $result['results'][0]['warning_details'] ?? [];
		$this->assertContains( 'prop_keys_dropped', array_column( $details, 'code' ) );
		$this->assertStringContainsString( '"image.src.caption"', implode( ' ', array_column( $details, 'message' ) ) );
	}

	private function given_linked_button_and_image( int $post_id ): array {
		$this->act_as_admin();

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="c1"><e-button configuration-id="b1"/><e-image configuration-id="i1"/></e-flexbox>',
			'element_config' => [
				'b1' => [
					'text' => 'Go',
					'link' => [
						'destination' => 'https://example.com',
						'isTargetBlank' => true,
						'tag' => 'a',
					],
				],
				'i1' => [
					'image' => [
						'src' => [
							'url' => 'https://example.com/photo.jpg',
							'alt' => 'A photo',
						],
						'size' => 'full',
					],
				],
			],
			'parent_id' => 'document',
		] );

		if ( is_wp_error( $result ) ) {
			$this->fail( 'Fixture setup failed: ' . $result->get_error_message() );
		}

		$this->assertArrayNotHasKey( 'warnings', $result, 'Fixture setup produced warnings.' );

		$children = $this->find_element_in_document( $post_id, $result['root_element_ids'][0] )['elements'];

		return [ $children[0]['id'], $children[1]['id'] ];
	}

	private function read_settings_from_structure( int $post_id, string $element_id ): array {
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );

		$result = ( new Get_Structure_Ability() )->execute( [
			'post_id' => $post_id,
			'element_id' => $element_id,
			'include_content' => true,
		] );

		$this->assertIsArray( $result );

		return (array) $result['elements'][0]['settings'];
	}

	private function assertOkOperation( $result, int $index ): void {
		$this->assertIsArray( $result, 'Expected success but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'ok', $result['status'], json_encode( $result ) );
		$this->assertSame( 'ok', $result['results'][ $index ]['status'] ?? null, json_encode( $result ) );
	}

	private function update_editor_settings( int $post_id, string $element_id, array $editor_settings ) {
		return ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $element_id,
					'editor_settings' => $editor_settings,
				],
			],
		] );
	}

	private function update_heading_style( int $post_id, string $heading_id, string $css ) {
		return ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $heading_id,
					'style' => $css,
				],
			],
		] );
	}

	public function test_execute__reports_staged_when_saving_to_a_published_page() {
		// Arrange
		$post_id = $this->create_published_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $heading_id ],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertTrue( $result['staged'] );
		$this->assertStringStartsWith( 'Change saved to a draft copy.', $result['llm_instructions'] );
	}

	public function test_execute__reports_staged_on_the_no_change_path_of_a_published_page() {
		// Arrange
		$post_id = $this->create_published_document();
		$this->given_heading_on_document( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'ghost' ],
			],
		] );

		// Assert
		$this->assertTrue( $result['staged'] );
	}

	public function test_execute__reports_not_staged_on_a_draft() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$heading_id = $this->given_heading_on_document( $post_id );

		// Act
		$saved = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $heading_id ],
			],
		] );
		$unchanged = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => 'ghost' ],
			],
		] );

		// Assert
		$this->assertFalse( $saved['staged'] );
		$this->assertStringNotContainsString( 'draft copy', $saved['llm_instructions'] ?? '' );
		$this->assertFalse( $unchanged['staged'] );
	}

	private function create_real_document(): int {
		return $this->factory()->create_and_get_custom_post( [ 'post_status' => 'draft' ] )->ID;
	}

	/**
	 * Autosave detection requires the autosave's `post_modified_gmt` to be strictly newer than the
	 * main post's, so the main post is backdated.
	 */
	private function create_published_document(): int {
		global $wpdb;

		$this->act_as_admin();
		$post_id = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'publish' ] )->ID;
		Plugin::$instance->documents->get( $post_id, false )->set_is_built_with_elementor( true );

		$wpdb->update( $wpdb->posts, [ 'post_modified_gmt' => gmdate( 'Y-m-d H:i:s', strtotime( '-1 day' ) ) ], [ 'ID' => $post_id ] );
		clean_post_cache( $post_id );

		return $post_id;
	}

	private function given_heading_on_document( int $post_id ): string {
		[ , $heading_id ] = $this->given_container_with_heading( $post_id );

		return $heading_id;
	}

	private function given_nested_containers( int $post_id ): array {
		$this->act_as_admin();

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="outer"><e-flexbox configuration-id="inner"/></e-flexbox>',
			'parent_id' => 'document',
		] );

		if ( is_wp_error( $result ) ) {
			$this->fail( 'Fixture setup failed: ' . $result->get_error_message() );
		}

		$outer_id = $result['root_element_ids'][0];
		$inner_id = $this->find_element_in_document( $post_id, $outer_id )['elements'][0]['id'] ?? null;
		$this->assertNotNull( $inner_id );

		return [ $outer_id, $inner_id ];
	}

	private function given_container_with_heading( int $post_id ): array {
		$this->act_as_admin();

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="c1"><e-heading configuration-id="h1"/></e-flexbox>',
			'parent_id' => 'document',
		] );

		if ( is_wp_error( $result ) ) {
			$this->fail( 'Fixture setup failed: ' . $result->get_error_message() );
		}

		$container_id = $result['root_element_ids'][0];
		$elements = Plugin::$instance->documents->get_doc_or_auto_save( $post_id, get_current_user_id() )->get_elements_data();

		foreach ( $elements as $element ) {
			if ( $element['id'] === $container_id ) {
				$heading_id = $element['elements'][0]['id'] ?? null;
				$this->assertNotNull( $heading_id );

				return [ $container_id, $heading_id ];
			}
		}

		$this->fail( 'Container not found after fixture setup.' );
	}

	private function given_v3_heading_on_document( int $post_id ): string {
		$id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $id,
				'elType' => 'widget',
				'widgetType' => 'heading',
				'settings' => [],
				'elements' => [],
			],
		] );

		return $id;
	}

	private function given_v3_widget_on_document( int $post_id, string $widget_type ): string {
		$id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $id,
				'elType' => 'widget',
				'widgetType' => $widget_type,
				'settings' => [],
				'elements' => [],
			],
		] );

		return $id;
	}

	private function given_fake_v3_widget_registered( string $type ): void {
		Plugin::$instance->widgets_manager->register( Fake_V3_Widget_Factory::create( $type ) );
	}

	private function given_v3_container_on_document( int $post_id ): string {
		$id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $id,
				'elType' => 'container',
				'settings' => [],
				'elements' => [],
			],
		] );

		return $id;
	}

	private function append_elements_to_document( int $post_id, array $new_elements ): void {
		$document = Plugin::$instance->documents->get( $post_id );
		$existing = $document->get_elements_data();
		$document->save( [ 'elements' => array_merge( is_array( $existing ) ? $existing : [], $new_elements ) ] );
	}

	private function random_element_id(): string {
		return substr( str_replace( '.', '', uniqid( '', true ) ), -7 );
	}

	private function find_element_in_document( int $post_id, string $id ): ?array {
		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();

		return $this->find_in_tree( $elements, $id );
	}

	private function find_in_tree( array $tree, string $id ): ?array {
		foreach ( $tree as $node ) {
			if ( isset( $node['id'] ) && $node['id'] === $id ) {
				return $node;
			}
			if ( ! empty( $node['elements'] ) ) {
				$found = $this->find_in_tree( $node['elements'], $id );
				if ( null !== $found ) {
					return $found;
				}
			}
		}

		return null;
	}

	private function given_dynamic_tags( array $tags ): void {
		$module = Dynamic_Tags_Module::fresh();

		$reflection = new \ReflectionClass( Dynamic_Tags_Editor_Config::class );
		$tags_prop = $reflection->getProperty( 'tags' );
		$tags_prop->setAccessible( true );
		$tags_prop->setValue( $module->registry, $tags );

		$module_reflection = new \ReflectionClass( Dynamic_Tags_Module::class );
		$instance_prop = $module_reflection->getProperty( 'instance' );
		$instance_prop->setAccessible( true );
		$instance_prop->setValue( null, $module );
	}

	private function given_kit_global_class( string $label, string $color ): string {
		( new Global_Class_Post_Type() )->register_post_type();
		$class_id = 'g-testcls';
		$data = [
			'type' => 'class',
			'variants' => [
				[
					'meta' => [
						'breakpoint' => 'desktop',
						'state' => null,
					],
					'props' => [
						'color' => [ '$$type' => 'color', 'value' => $color ],
					],
					'custom_css' => null,
				],
			],
		];

		Global_Class_Post::create( $class_id, $label, $data );

		$kit = Plugin::$instance->kits_manager->get_active_kit();
		Global_Classes_Order::make( $kit )->set_order( [ $class_id ] );
		Global_Classes_Labels::make( $kit )->set_labels( [ $class_id => $label ] );

		return $class_id;
	}

	private function with_interactions_inactive( callable $callback ) {
		$experiments = Plugin::$instance->experiments;
		$name = Interactions_Module::EXPERIMENT_NAME;
		$original_default = $experiments->get_features( $name )['default'];
		$feature_option_key = $experiments->get_feature_option_key( $name );
		$original_option = get_option( $feature_option_key );

		$experiments->set_feature_default_state( $name, Experiments_Manager::STATE_INACTIVE );
		update_option( $feature_option_key, Experiments_Manager::STATE_INACTIVE );

		try {
			return $callback();
		} finally {
			$experiments->set_feature_default_state( $name, $original_default );
			update_option( $feature_option_key, $original_option );
		}
	}

	public function test_move__succeeds_when_page_has_preexisting_honeypot_violation() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_form_with_two_honeypots( $post_id );
		[ $unrelated_container_id ] = $this->given_nested_containers( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'move',
					'element_id' => $unrelated_container_id,
					'new_parent_id' => 'document',
					'index' => 0,
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
	}

	public function test_duplicate__succeeds_when_page_has_preexisting_honeypot_violation() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_form_with_two_honeypots( $post_id );
		[ $unrelated_container_id ] = $this->given_nested_containers( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $unrelated_container_id,
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
	}

	public function test_duplicate__rejects_duplicating_container_with_honeypot_when_form_already_has_one() {
		// Arrange: form has a container with honeypot + another container with honeypot
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->given_form_with_atom_in_container( $post_id, 'e-form-honeypot' );

		// Act: duplicate the container (would create a second honeypot in the form)
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $container_id,
				],
			],
		] );

		// Assert: should be rejected because form would have 2 honeypots
		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_invalid_form_structure', $result['results'][0]['code'] );
	}

	public function test_duplicate__rejects_duplicating_container_with_recaptcha_score_when_form_already_has_one() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->given_form_with_atom_in_container( $post_id, 'e-form-recaptcha-score' );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $container_id,
				],
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_invalid_form_structure', $result['results'][0]['code'] );
		$this->assertStringContainsString( 'Score-based reCAPTCHA', $result['results'][0]['message'] );
	}

	public function test_duplicate__rejects_when_page_has_preexisting_violation_and_new_violation_introduced() {
		// Arrange: form A has 2 honeypots (pre-existing violation), form B has honeypot in container
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_form_with_two_honeypots( $post_id );
		$container_in_form_b = $this->given_form_with_atom_in_container( $post_id, 'e-form-honeypot' );

		// Act: duplicate container in form B (would create a new violation in form B)
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $container_in_form_b,
				],
			],
		] );

		// Assert: should be rejected because form B would now have 2 honeypots
		// (pre-existing violation in form A is ignored)
		$this->assertIsArray( $result );
		$this->assertSame( 'error', $result['status'] );
		$this->assertSame( 'elementor_invalid_form_structure', $result['results'][0]['code'] );
	}

	public function test_execute__rejects_structural_edits_inside_a_widget_per_op() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$widget = $this->given_widget_with_slot_on_document( $post_id );
		$page_heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $widget['part'] ],
				[ 'action' => 'duplicate', 'element_id' => $widget['part'] ],
				[ 'action' => 'move', 'element_id' => $widget['part'], 'new_parent_id' => 'document' ],
				[ 'action' => 'move', 'element_id' => $widget['slot'], 'new_parent_id' => 'document' ],
				[ 'action' => 'move', 'element_id' => $page_heading_id, 'new_parent_id' => $widget['root'] ],
			],
		] );

		// Assert.
		$this->assertSame( 'error', $result['status'] );
		foreach ( $result['results'] as $row ) {
			$this->assertSame( 'elementor_widget_structure_closed', $row['code'] );
		}
		$this->assertNotNull( $this->find_element_in_document( $post_id, $widget['part'] ) );
	}

	public function test_execute__allows_content_edits_slot_edits_and_whole_widget_edits() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$widget = $this->given_widget_with_slot_on_document( $post_id );
		$page_heading_id = $this->given_heading_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'update', 'element_id' => $widget['part'], 'settings' => [ 'title' => 'Updated' ] ],
				[ 'action' => 'move', 'element_id' => $page_heading_id, 'new_parent_id' => $widget['slot'] ],
				[ 'action' => 'delete', 'element_id' => $widget['slot_child'] ],
				[ 'action' => 'duplicate', 'element_id' => $widget['root'] ],
			],
		] );

		// Assert.
		$this->assertSame( 'ok', $result['status'], wp_json_encode( $result['results'] ) );
		$this->assertSame( $page_heading_id, $this->find_element_in_document( $post_id, $widget['slot'] )['elements'][0]['id'] );
	}

	public function test_execute__does_not_guard_widgets_while_the_experiment_is_off() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$widget = $this->given_widget_with_slot_on_document( $post_id );

		// Act.
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $widget['part'] ],
			],
		] );

		// Assert.
		$this->assertOkOperation( $result, 0 );
		$this->assertNull( $this->find_element_in_document( $post_id, $widget['part'] ) );
	}

	public function test_execute__duplicates_moves_and_deletes_repeater_items_within_their_range() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$list = $this->given_list_widget_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'duplicate', 'element_id' => $list['items'][0] ],
				[ 'action' => 'move', 'element_id' => $list['items'][1], 'new_parent_id' => $list['container'], 'index' => 0 ],
				[ 'action' => 'duplicate', 'element_id' => $list['items'][0] ],
			],
		] );

		// Assert.
		$this->assertSame( 'partial_error', $result['status'] );
		$this->assertSame( 'ok', $result['results'][0]['status'] );
		$this->assertSame( 'ok', $result['results'][1]['status'] );
		$this->assertSame( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $result['results'][2]['code'] );

		$items = $this->find_element_in_document( $post_id, $list['container'] )['elements'];
		$this->assertCount( Closed_Structure_Factory::LIST_MAX_ITEMS, $items );
		$this->assertSame( $list['items'][1], $items[0]['id'] );
	}

	public function test_execute__rejects_moving_a_repeater_item_out_of_its_list() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$list = $this->given_list_widget_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'move', 'element_id' => $list['items'][0], 'new_parent_id' => 'document' ],
			],
		] );

		// Assert.
		$this->assertSame( Closed_Structure::ERROR_CODE, $result['results'][0]['code'] );
	}

	public function test_execute__fills_an_emptied_repeater_with_add_item_and_edits_the_new_item() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$list = $this->given_list_widget_on_document( $post_id, 0 );
		$ability = $this->make_ability_with_widget_registry( Closed_Structure_Factory::make_registry() );

		// Act.
		$added = $ability->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'add_item', 'element_id' => $list['root'], 'repeater' => 'items' ],
				[ 'action' => 'add_item', 'element_id' => $list['root'], 'repeater' => 'items' ],
			],
		] );
		$second_id = $added['results'][1]['new_element_id'];
		$moved = $ability->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'move', 'element_id' => $second_id, 'new_parent_id' => $list['container'], 'index' => 0 ],
			],
		] );

		// Assert.
		$this->assertSame( 'ok', $added['status'], wp_json_encode( $added['results'] ) );
		$this->assertSame( 'ok', $moved['status'], wp_json_encode( $moved['results'] ) );

		$items = $this->find_element_in_document( $post_id, $list['container'] )['elements'];
		$this->assertSame( [ $second_id, $added['results'][0]['new_element_id'] ], array_column( $items, 'id' ) );
		$this->assertSame( 'item_title', $items[0]['elements'][0]['part'] );
	}

	public function test_execute__changes_paired_items_of_linked_repeaters_together() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$registry = Closed_Structure_Factory::make_registry();
		$root = ( new Widget_Instance_Factory() )->create( $registry->get( Closed_Structure_Factory::TABS_WIDGET_ID ) );
		$this->append_elements_to_document( $post_id, [ $root ] );
		[ $tab_list, $panel_area ] = $root['elements'];
		$tab_ids = array_column( $tab_list['elements'], 'id' );
		$panel_ids = array_column( $panel_area['elements'], 'id' );

		// Act.
		$result = $this->make_ability_with_widget_registry( $registry )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'move', 'element_id' => $tab_ids[1], 'new_parent_id' => $tab_list['id'], 'index' => 0 ],
				[ 'action' => 'duplicate', 'element_id' => $panel_ids[0] ],
				[ 'action' => 'duplicate', 'element_id' => $panel_ids[0] ],
				[ 'action' => 'delete', 'element_id' => $tab_ids[1] ],
			],
		] );

		// Assert.
		$rows = $result['results'];
		$this->assertSame( [ [ 'repeater' => 'panels', 'element_id' => $panel_ids[1] ] ], $rows[0]['linked_items'] );
		$this->assertSame( $tab_ids[0], $rows[1]['linked_items'][0]['element_id'] );
		$this->assertSame( Closed_Structure::REPEATER_LIMIT_ERROR_CODE, $rows[2]['code'] );
		$this->assertSame( 'ok', $rows[3]['status'] );
		$this->assertSame(
			[ $tab_ids[0], $rows[1]['linked_items'][0]['new_element_id'] ],
			array_column( $this->find_element_in_document( $post_id, $tab_list['id'] )['elements'], 'id' )
		);
		$this->assertSame(
			[ $panel_ids[0], $rows[1]['new_element_id'] ],
			array_column( $this->find_element_in_document( $post_id, $panel_area['id'] )['elements'], 'id' )
		);
	}

	public function test_execute__updates_widget_preset_and_keeps_parts_and_local_styles() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$registry = $this->make_widget_update_registry();
		$widget = $this->given_card_widget_with_local_style_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_widget_registry( $registry )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $widget['root'],
					'widget' => [
						'presets' => [
							Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
						],
					],
				],
			],
		] );

		// Assert.
		$this->assertOkOperation( $result, 0 );
		$saved_root = $this->find_element_in_document( $post_id, $widget['root'] );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$saved_root[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);
		$this->assertSame( $widget['styles'], $saved_root['styles'] );
		$this->assertSame( $widget['title'], $saved_root['elements'][0]['id'] );
	}

	public function test_execute__round_trips_widget_presets_and_settings_through_get_page_structure() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		$registry = $this->make_widget_update_registry();
		$card = $this->given_card_widget_with_local_style_on_document( $post_id );
		$timer_root_id = $this->given_timer_widget_on_document( $post_id );
		$ability = $this->make_ability_with_widget_registry( $registry );
		$structure_ability = new Get_Structure_Ability( null, null, $registry );

		// Act: update preset and settings, read via get-page-structure, then write the read values back.
		$first = $ability->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $card['root'],
					'widget' => [
						'presets' => [
							Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
						],
					],
				],
				[
					'action' => 'update',
					'element_id' => $timer_root_id,
					'widget' => [
						'settings' => [
							'duration' => 10,
							'message' => 'Ready',
						],
					],
				],
			],
		] );

		$structure = $structure_ability->execute( [ 'post_id' => $post_id ] );
		$read_presets = $structure['elements'][0][ Widget_Markers::WIDGET_KEY ]['values']['presets'] ?? null;
		$read_settings = $structure['elements'][1][ Widget_Markers::WIDGET_KEY ]['settings'] ?? null;

		$second = $ability->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $card['root'],
					'widget' => [
						'presets' => $read_presets,
					],
				],
				[
					'action' => 'update',
					'element_id' => $timer_root_id,
					'widget' => [
						'settings' => $read_settings,
					],
				],
			],
		] );

		// Assert.
		$this->assertOkOperation( $first, 0 );
		$this->assertOkOperation( $first, 1 );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$read_presets
		);
		$this->assertSame( [ 'duration' => 10, 'message' => 'Ready' ], $read_settings );
		$this->assertOkOperation( $second, 0 );
		$this->assertOkOperation( $second, 1 );
		$this->assertEmpty( $second['results'][0]['warnings'] ?? [] );
		$this->assertEmpty( $second['results'][1]['warnings'] ?? [] );
	}

	public function test_execute__applies_editor_settings_and_widget_update_together() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$registry = $this->make_widget_update_registry();
		$widget = $this->given_card_widget_with_local_style_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_widget_registry( $registry )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $widget['root'],
					'editor_settings' => [ 'name' => 'Hero Card' ],
					'widget' => [
						'presets' => [
							Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
						],
					],
				],
			],
		] );

		// Assert.
		$this->assertOkOperation( $result, 0 );
		$saved_root = $this->find_element_in_document( $post_id, $widget['root'] );
		$this->assertSame( 'Hero Card', $saved_root['editor_settings']['title'] ?? null );
		$this->assertSame(
			[ Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID ],
			$saved_root[ Widget_Markers::WIDGET_KEY ]['values']['presets']
		);
	}

	public function test_execute__widget_update_on_part_fails_per_op_while_sibling_op_saves() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$registry = $this->make_widget_update_registry();
		$widget = $this->given_card_widget_with_local_style_on_document( $post_id );

		// Act.
		$result = $this->make_ability_with_widget_registry( $registry )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $widget['title'],
					'widget' => [
						'presets' => [
							Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::OTHER_OPTION_ID,
						],
					],
				],
				[
					'action' => 'update',
					'element_id' => $widget['title'],
					'settings' => [ 'title' => 'Kept Sibling' ],
				],
			],
		] );

		// Assert.
		$this->assertSame( 'partial_error', $result['status'] );
		$this->assertSame( Widget_Instance_Expander::ERROR_CODE, $result['results'][0]['code'] );
		$this->assertSame( 'ok', $result['results'][1]['status'] );
		$saved_title = $this->find_element_in_document( $post_id, $widget['title'] );
		$this->assertSame( 'Kept Sibling', $saved_title['settings']['title']['value'] ?? null );
	}

	private function make_widget_update_registry(): Widgets_Definitions_Registry {
		$registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make( Native_Widgets::make( [ Settings_Widget_Fixture::class ] ) ),
			new Definition_Migrator( Migrations_Orchestrator::make() ),
			fn () => null
		);

		$registry->register( Composite_Widgets_Registry_Factory::definition( Composite_Widgets_Registry_Factory::CODE_WIDGET_ID ) );
		$registry->register( Settings_Widget_Fixture::definition()->build() );

		return $registry;
	}

	private function make_ability_with_widget_registry( Widgets_Definitions_Registry $registry ): Manage_Elements_Ability {
		return new Manage_Elements_Ability( null, new Closed_Structure( $registry ), $registry );
	}

	/**
	 * @return array{root: string, title: string, styles: array}
	 */
	private function given_card_widget_with_local_style_on_document( int $post_id ): array {
		$root_id = $this->random_element_id();
		$title_id = $this->random_element_id();
		$styles = [
			'e-' . $root_id . '-local' => [
				'id' => 'e-' . $root_id . '-local',
				'label' => 'local',
				'type' => 'class',
				'variants' => [],
			],
		];

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $root_id,
				'elType' => 'e-flexbox',
				'settings' => [],
				'styles' => $styles,
				Widget_Markers::PART_KEY => 'root',
				Widget_Markers::WIDGET_KEY => [
					'id' => Composite_Widgets_Registry_Factory::CODE_WIDGET_ID,
					'version' => Composite_Widgets_Registry_Factory::WIDGET_VERSION,
					'values' => [
						'presets' => [
							Composite_Widgets_Registry_Factory::PRESET_ID => Composite_Widgets_Registry_Factory::DEFAULT_OPTION_ID,
						],
					],
				],
				'elements' => [
					[
						'id' => $title_id,
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'settings' => [],
						Widget_Markers::PART_KEY => 'title',
						'elements' => [],
					],
				],
			],
		] );

		return [
			'root' => $root_id,
			'title' => $title_id,
			'styles' => $styles,
		];
	}

	private function given_timer_widget_on_document( int $post_id ): string {
		$root_id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $root_id,
				'elType' => 'e-flexbox',
				'settings' => [],
				Widget_Markers::PART_KEY => 'root',
				Widget_Markers::WIDGET_KEY => [
					'id' => Settings_Widget_Fixture::ID,
					'version' => 1,
				],
				'elements' => [
					[
						'id' => $this->random_element_id(),
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'settings' => [],
						Widget_Markers::PART_KEY => 'label',
						'elements' => [],
					],
				],
			],
		] );

		return $root_id;
	}

	/**
	 * @return array{root: string, container: string, items: string[]}
	 */
	private function given_list_widget_on_document( int $post_id, int $item_count = 2 ): array {
		$ids = [
			'root' => $this->random_element_id(),
			'container' => $this->random_element_id(),
			'items' => $item_count ? array_map( fn () => $this->random_element_id(), range( 1, $item_count ) ) : [],
		];

		$items = array_map( fn ( string $item_id ) => [
			'id' => $item_id,
			'elType' => 'e-flexbox',
			'settings' => [],
			'part' => 'item',
			'elements' => [
				[
					'id' => $this->random_element_id(),
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'settings' => [],
					'part' => 'item_title',
					'elements' => [],
				],
			],
		], $ids['items'] );

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $ids['root'],
				'elType' => 'e-flexbox',
				'settings' => [],
				'part' => 'root',
				'widget' => [ 'id' => Closed_Structure_Factory::LIST_WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[
						'id' => $ids['container'],
						'elType' => 'e-flexbox',
						'settings' => [],
						'part' => 'items',
						'elements' => $items,
					],
				],
			],
		] );

		return $ids;
	}

	private function make_ability_with_closed_structure(): Manage_Elements_Ability {
		return new Manage_Elements_Ability( null, Closed_Structure_Factory::make() );
	}

	/**
	 * @return array{root: string, part: string, slot: string, slot_child: string}
	 */
	private function given_widget_with_slot_on_document( int $post_id ): array {
		$ids = [
			'root' => $this->random_element_id(),
			'part' => $this->random_element_id(),
			'slot' => $this->random_element_id(),
			'slot_child' => $this->random_element_id(),
		];

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $ids['root'],
				'elType' => 'e-flexbox',
				'settings' => [],
				'part' => 'root',
				'widget' => [ 'id' => Closed_Structure_Factory::WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[
						'id' => $ids['part'],
						'elType' => 'widget',
						'widgetType' => 'e-heading',
						'settings' => [],
						'part' => 'title',
						'elements' => [],
					],
					[
						'id' => $ids['slot'],
						'elType' => 'e-flexbox',
						'settings' => [],
						'part' => 'content',
						'slot' => true,
						'elements' => [
							[
								'id' => $ids['slot_child'],
								'elType' => 'e-flexbox',
								'settings' => [],
								'elements' => [],
							],
						],
					],
				],
			],
		] );

		return $ids;
	}

	private function given_form_element_registered(): void {
		if ( Plugin::$instance->elements_manager->get_element_types( Atomic_Form_Promotion::get_type() ) ) {
			return;
		}

		Plugin::$instance->elements_manager->register_element_type( new Atomic_Form_Promotion() );
		$this->registered_form_element = true;
	}

	private function given_form_with_two_honeypots( int $post_id ): void {
		$this->given_form_element_registered();

		$form_id = $this->random_element_id();
		$honeypot1_id = $this->random_element_id();
		$honeypot2_id = $this->random_element_id();
		$submit_id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $form_id,
				'elType' => 'e-form',
				'settings' => [],
				'elements' => [
					[
						'id' => $honeypot1_id,
						'elType' => 'widget',
						'widgetType' => 'e-form-honeypot',
						'settings' => [],
						'elements' => [],
					],
					[
						'id' => $honeypot2_id,
						'elType' => 'widget',
						'widgetType' => 'e-form-honeypot',
						'settings' => [],
						'elements' => [],
					],
					[
						'id' => $submit_id,
						'elType' => 'widget',
						'widgetType' => 'e-form-submit-button',
						'settings' => [],
						'elements' => [],
					],
				],
			],
		] );
	}

	public function test_move__skips_move_that_would_nest_link_in_link_and_reports_it() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $linked_container_id, $loose_button_id ] = $this->given_linked_container_and_loose_linked_button( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'move',
					'element_id' => $loose_button_id,
					'new_parent_id' => $linked_container_id,
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( $loose_button_id, $result['results'][0]['omitted'][0]['element_id'] );
		$this->assertSame( $linked_container_id, $result['results'][0]['omitted'][0]['conflicts_with'] );
		$this->assertContains( 'nesting_move_skipped', array_column( $result['results'][0]['warning_details'], 'code' ) );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertSame( $loose_button_id, $elements[1]['id'] );
	}

	public function test_update__removes_link_set_on_element_inside_linked_container_and_reports_it() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		[ $container_id, , $inner_button_id ] = $this->given_linked_container_and_loose_linked_button( $post_id );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $inner_button_id,
					'settings' => [ 'link' => [ 'destination' => 'https://example.com/inner' ] ],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$omitted = $result['results'][0]['omitted'][0];
		$this->assertSame( 'link_removed', $omitted['action'] );
		$this->assertSame( $inner_button_id, $omitted['element_id'] );
		$this->assertSame( $container_id, $omitted['conflicts_with'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertArrayHasKey( 'link', $elements[0]['settings'] );
		$this->assertArrayNotHasKey( 'link', $elements[0]['elements'][0]['settings'] ?? [] );
	}

	public function test_update__drops_new_outer_link_and_keeps_existing_inner_link() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->random_element_id();
		$button_id = $this->random_element_id();
		$this->append_elements_to_document( $post_id, [
			[
				'id' => $container_id,
				'elType' => 'e-flexbox',
				'settings' => [],
				'elements' => [
					[
						'id' => $button_id,
						'elType' => 'widget',
						'widgetType' => 'e-button',
						'settings' => $this->link_settings(),
						'elements' => [],
					],
				],
			],
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $container_id,
					'settings' => [ 'link' => [ 'destination' => 'https://example.com/outer' ] ],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$omitted = $result['results'][0]['omitted'][0];
		$this->assertSame( $container_id, $omitted['element_id'] );
		$this->assertSame( $button_id, $omitted['conflicts_with'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertArrayNotHasKey( 'link', $elements[0]['settings'] ?? [] );
		$this->assertArrayHasKey( 'link', $elements[0]['elements'][0]['settings'] );
	}

	public function test_duplicate__removes_link_from_copy_that_lands_inside_linked_container() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->random_element_id();
		$button_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			[
				'id' => $container_id,
				'elType' => 'e-flexbox',
				'settings' => $this->link_settings(),
				'elements' => [
					[
						'id' => $button_id,
						'elType' => 'widget',
						'widgetType' => 'e-button',
						'settings' => $this->link_settings(),
						'elements' => [],
					],
				],
			],
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $button_id,
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$new_id = $result['results'][0]['new_element_id'];
		$this->assertSame( $new_id, $result['results'][0]['omitted'][0]['element_id'] );

		$children = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'];
		$this->assertSame( $button_id, $children[0]['id'] );
		$this->assertArrayHasKey( 'link', $children[0]['settings'] );
		$this->assertSame( $new_id, $children[1]['id'] );
		$this->assertArrayNotHasKey( 'link', $children[1]['settings'] ?? [] );
	}

	public function test_duplicate__allows_duplicating_link_inside_unlinked_container() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->random_element_id();
		$button_id = $this->random_element_id();
		$this->append_elements_to_document( $post_id, [
			[
				'id' => $container_id,
				'elType' => 'e-flexbox',
				'settings' => [],
				'elements' => [
					[
						'id' => $button_id,
						'elType' => 'widget',
						'widgetType' => 'e-button',
						'settings' => $this->link_settings(),
						'elements' => [],
					],
				],
			],
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'duplicate',
					'element_id' => $button_id,
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
	}

	public function test_duplicate__drops_whole_copy_when_a_menu_copy_would_land_inside_a_link() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->random_element_id();
		$menu_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $container_id, 'e-flexbox', $this->link_settings(), [
				$this->element( $menu_id, 'e-menu' ),
			] ),
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [ [ 'action' => 'duplicate', 'element_id' => $menu_id ] ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'new_element_id', $result['results'][0] );
		$this->assertSame( 'element_removed', $result['results'][0]['omitted'][0]['action'] );
		$this->assertCount( 1, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'] );
	}

	public function test_move__skips_moving_a_menu_into_a_link() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu_id = $this->random_element_id();
		$container_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $menu_id, 'e-menu' ),
			$this->element( $container_id, 'e-flexbox', $this->link_settings() ),
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [ [ 'action' => 'move', 'element_id' => $menu_id, 'new_parent_id' => $container_id ] ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( $container_id, $result['results'][0]['omitted'][0]['conflicts_with'] );
		$this->assertSame( $menu_id, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['id'] );
	}

	public function test_update__removes_link_set_on_content_of_a_linked_menu_item() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$item_id = $this->random_element_id();
		$button_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $this->random_element_id(), 'e-menu', [], [
				$this->element( $this->random_element_id(), 'e-menu-items', [], [
					$this->element( $this->random_element_id(), 'e-menu-entry', [], [
						$this->element( $item_id, 'e-menu-item', $this->link_settings(), [
							$this->element( $button_id, 'e-button' ),
						] ),
					] ),
				] ),
			] ),
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $button_id,
					'settings' => [ 'link' => [ 'destination' => 'https://example.com/button' ] ],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'link_removed', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( $item_id, $result['results'][0]['omitted'][0]['conflicts_with'] );
	}

	public function test_update__drops_new_outer_link_instead_of_removing_a_menu_inside_it() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$container_id = $this->random_element_id();
		$menu_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $container_id, 'e-flexbox', [], [ $this->element( $menu_id, 'e-menu' ) ] ),
		] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[
					'action' => 'update',
					'element_id' => $container_id,
					'settings' => [ 'link' => [ 'destination' => 'https://example.com/outer' ] ],
				],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'link_removed', $result['results'][0]['omitted'][0]['action'] );

		$container = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( $menu_id, $container['elements'][0]['id'] );
		$this->assertArrayNotHasKey( 'link', $container['settings'] ?? [] );
	}

	public function test_delete__skips_deleting_the_last_menu_entry_and_reports_it() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'only' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'delete', 'element_id' => $menu['entries']['only'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'delete_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( 'menu_structure_operation_skipped', $result['results'][0]['omitted'][0]['code'] );
		$this->assertSame( $menu['items'], $result['results'][0]['omitted'][0]['conflicts_with'] );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['entries']['only'] ) );
	}

	public function test_delete__removes_a_menu_entry_when_others_remain() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'delete', 'element_id' => $menu['entries']['first'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$this->assertNull( $this->find_element_in_document( $post_id, $menu['entries']['first'] ) );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['entries']['second'] ) );
	}

	public function test_delete__skips_deleting_a_locked_menu_shell() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );

		foreach ( [ 'items', 'toggle', 'closed', 'open', 'item_first' ] as $shell ) {
			// Act
			$result = $this->run_operation( $post_id, [ 'action' => 'delete', 'element_id' => $menu[ $shell ] ?? $menu['entry_items']['first'] ] );

			// Assert
			$this->assertOkOperation( $result, 0 );
			$this->assertSame( 'delete_skipped', $result['results'][0]['omitted'][0]['action'], $shell );
		}

		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['items'] ) );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['toggle'] ) );
	}

	public function test_move__skips_moving_a_locked_menu_shell() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$target_id = $this->random_element_id();
		$this->append_to_raw_elements( $post_id, [ $this->element( $target_id, 'e-flexbox' ) ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'move', 'element_id' => $menu['toggle'], 'new_parent_id' => $target_id ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( 'menu_structure_operation_skipped', $result['results'][0]['omitted'][0]['code'] );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['toggle'] ) );
	}

	public function test_duplicate__skips_duplicating_a_locked_menu_shell() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['items'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'duplicate_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertArrayNotHasKey( 'new_element_id', $result['results'][0] );
		$this->assertCount( 2, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'] );
	}

	public function test_duplicate__copies_a_menu_entry_with_its_content() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['entries']['first'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$copy = $this->find_element_in_document( $post_id, $result['results'][0]['new_element_id'] );
		$this->assertSame( 'e-menu-entry', $copy['elType'] );
		$this->assertSame( 'e-menu-item', $copy['elements'][0]['elType'] );
		$this->assertNotSame( $menu['entry_items']['first'], $copy['elements'][0]['id'] );
	}

	public function test_duplicate__copies_a_menu_entry_with_submenu_on_keeping_both_layers_with_new_ids() {
		// Arrange
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$submenu_on = [ 'submenu' => [ '$$type' => 'boolean', 'value' => true ] ];
		$trigger_id = $this->random_element_id();
		$submenu_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $this->random_element_id(), 'e-menu', [], [
				$this->element( $this->random_element_id(), 'e-menu-items', [], [
					$this->element( $menu['entries']['first'], 'e-menu-entry', $submenu_on, [
						$this->element( $menu['entry_items']['first'], 'e-menu-item' ),
						$this->element( $trigger_id, 'e-menu-submenu-trigger' ),
						$this->element( $submenu_id, 'e-menu-submenu' ),
					] ),
				] ),
				$this->element( $this->random_element_id(), 'e-menu-toggle', [], [
					$this->element( $this->random_element_id(), 'e-menu-toggle-closed' ),
					$this->element( $this->random_element_id(), 'e-menu-toggle-open' ),
				] ),
			] ),
		] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['entries']['first'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$copy = $this->find_element_in_document( $post_id, $result['results'][0]['new_element_id'] );
		$copied_types = array_column( $copy['elements'], 'elType' );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], $copied_types );
		$copied_ids = array_column( $copy['elements'], 'id' );
		$this->assertNotContains( $trigger_id, $copied_ids );
		$this->assertNotContains( $submenu_id, $copied_ids );
		$this->assertSame( $submenu_on, $copy['settings'] );
	}

	public function test_move__blocks_moving_a_non_last_entry_into_a_toggle() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );
		$toggle_open = $menu['open'];

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'move',
			'element_id' => $menu['entries']['first'],
			'new_parent_id' => $toggle_open,
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( $menu['entries']['first'], $result['results'][0]['omitted'][0]['element_id'] );
		$this->assertArrayNotHasKey( 'new_element_id', $result['results'][0] );
	}

	public function test_move__blocks_moving_an_entry_into_an_existing_submenu_and_keeps_it_in_place() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );
		$this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entries']['first'],
			'settings' => [ 'submenu' => true ],
		] );
		$first_entry = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$submenu_id = array_column( $first_entry['elements'], 'id', 'elType' )['e-menu-submenu'];

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'move',
			'element_id' => $menu['entries']['second'],
			'new_parent_id' => $submenu_id,
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( 'menu_structure_operation_skipped', $result['results'][0]['omitted'][0]['code'] );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['entries']['second'] ) );
		$this->assertArrayNotHasKey( 'new_element_id', $result['results'][0] );
	}

	public function test_move__blocks_moving_a_heading_into_the_menu_items() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$heading_id = $this->random_element_id();
		$this->append_to_raw_elements( $post_id, [
			$this->element( $heading_id, 'e-heading' ),
		] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'move',
			'element_id' => $heading_id,
			'new_parent_id' => $menu['items'],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$this->assertSame( $heading_id, $result['results'][0]['omitted'][0]['element_id'] );
		$this->assertArrayNotHasKey( 'new_element_id', $result['results'][0] );
	}

	public function test_move__allows_reordering_content_inside_a_menu_item() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$first_paragraph = $this->random_element_id();
		$second_paragraph = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $this->random_element_id(), 'e-menu', [], [
				$this->element( $this->random_element_id(), 'e-menu-items', [], [
					$this->element( $menu['entries']['first'], 'e-menu-entry', [], [
						$this->element( $menu['entry_items']['first'], 'e-menu-item', [], [
							$this->element( $first_paragraph, 'e-paragraph' ),
							$this->element( $second_paragraph, 'e-paragraph' ),
						] ),
					] ),
				] ),
				$this->element( $this->random_element_id(), 'e-menu-toggle', [], [
					$this->element( $this->random_element_id(), 'e-menu-toggle-closed' ),
					$this->element( $this->random_element_id(), 'e-menu-toggle-open' ),
				] ),
			] ),
		] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'move',
			'element_id' => $second_paragraph,
			'new_parent_id' => $menu['entry_items']['first'],
			'index' => 0,
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
	}

	public function test_move__allows_moving_an_svg_between_toggle_states() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$svg_id = $this->random_element_id();
		$this->write_raw_elements( $post_id, [
			$this->element( $this->random_element_id(), 'e-menu', [], [
				$this->element( $this->random_element_id(), 'e-menu-items', [], [
					$this->element( $menu['entries']['first'], 'e-menu-entry', [], [
						$this->element( $menu['entry_items']['first'], 'e-menu-item' ),
					] ),
				] ),
				$this->element( $this->random_element_id(), 'e-menu-toggle', [], [
					$this->element( $menu['closed'], 'e-menu-toggle-closed', [], [
						$this->element( $svg_id, 'e-svg' ),
					] ),
					$this->element( $menu['open'], 'e-menu-toggle-open' ),
				] ),
			] ),
		] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'move',
			'element_id' => $svg_id,
			'new_parent_id' => $menu['open'],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
	}

	public function test_update__renaming_a_menu_entry_leaves_its_content_unchanged() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$before = array_column( $this->find_element_in_document( $post_id, $menu['entries']['first'] )['elements'], 'id' );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entries']['first'],
			'editor_settings' => [ 'name' => 'Renamed' ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$entry = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$this->assertSame( 'Renamed', $entry['editor_settings']['title'] );
		$this->assertSame( $before, array_column( $entry['elements'], 'id' ) );
	}

	public function test_delete__deletes_one_entry_and_skips_the_last_one_in_the_same_call() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );

		// Act
		$result = ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [
				[ 'action' => 'delete', 'element_id' => $menu['entries']['first'] ],
				[ 'action' => 'delete', 'element_id' => $menu['entries']['second'] ],
			],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertOkOperation( $result, 1 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$this->assertSame( 'delete_skipped', $result['results'][1]['omitted'][0]['action'] );
		$this->assertNotNull( $this->find_element_in_document( $post_id, $menu['entries']['second'] ) );
	}

	public function test_delete__still_deletes_a_whole_menu() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'delete', 'element_id' => $menu['menu'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$this->assertNull( $this->find_element_in_document( $post_id, $menu['menu'] ) );
	}

	public function test_duplicate__still_duplicates_a_whole_menu() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['menu'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$this->assertCount( 2, Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_move__reorders_entries_inside_the_same_menu() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first', 'second' ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'move', 'element_id' => $menu['entries']['second'], 'new_parent_id' => $menu['items'], 'index' => 0 ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$items = $this->find_element_in_document( $post_id, $menu['items'] );
		$this->assertSame( [ $menu['entries']['second'], $menu['entries']['first'] ], array_column( $items['elements'], 'id' ) );
	}

	public function test_move__skips_moving_the_last_entry_into_another_menu() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$source = $this->given_menu( $post_id, [ 'only' ] );
		$target = $this->given_menu( $post_id, [ 'other' ], true );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'move', 'element_id' => $source['entries']['only'], 'new_parent_id' => $target['items'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( 'move_skipped', $result['results'][0]['omitted'][0]['action'] );
		$items = $this->find_element_in_document( $post_id, $source['items'] );
		$this->assertSame( [ $source['entries']['only'] ], array_column( $items['elements'], 'id' ) );
	}

	public function test_duplicate__refuses_the_copy_submenu_when_the_license_locks_submenu_creation() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$this->run_operation( $post_id, [ 'action' => 'update', 'element_id' => $menu['entries']['first'], 'settings' => [ 'submenu' => true ] ] );
		remove_all_filters( 'elementor/atomic-widgets/menu/submenu/is_locked' );
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['entries']['first'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertContains( 'menu_submenu_refused', array_column( $result['results'][0]['omitted'] ?? [], 'code' ) );
		$copy = $this->find_element_in_document( $post_id, $result['results'][0]['new_element_id'] );
		$this->assertSame( [ 'e-menu-item' ], array_column( $copy['elements'], 'elType' ) );
		$this->assertFalse( $copy['settings']['submenu']['value'] ?? true );
		$source = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $source['elements'], 'elType' ) );
	}

	public function test_duplicate__keeps_the_copy_submenu_when_the_license_allows_submenu_creation() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );
		$this->run_operation( $post_id, [ 'action' => 'update', 'element_id' => $menu['entries']['first'], 'settings' => [ 'submenu' => true ] ] );

		// Act
		$result = $this->run_operation( $post_id, [ 'action' => 'duplicate', 'element_id' => $menu['entries']['first'] ] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$copy = $this->find_element_in_document( $post_id, $result['results'][0]['new_element_id'] );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $copy['elements'], 'elType' ) );
	}

	public function test_update__keeps_the_submenu_off_when_the_license_locks_submenu_creation() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entries']['first'],
			'settings' => [ 'submenu' => true ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$omitted = $result['results'][0]['omitted'][0];
		$this->assertSame( 'menu_submenu_refused', $omitted['code'] );
		$this->assertSame( 'setting_reset', $omitted['action'] );
		$this->assertSame( $menu['entries']['first'], $omitted['element_id'] );
		$entry = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$this->assertSame( [ 'e-menu-item' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertNotTrue( $entry['settings']['submenu']['value'] ?? false );
	}

	public function test_update__keeps_the_other_settings_when_it_refuses_the_submenu() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entries']['first'],
			'settings' => [ 'submenu' => true ],
			'editor_settings' => [ 'name' => 'Products' ],
		] );

		// Assert
		$entry = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$this->assertSame( 'Products', $entry['editor_settings']['title'] );
	}

	public function test_update__adds_the_default_trigger_and_submenu_when_the_submenu_is_turned_on() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_false' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu( $post_id, [ 'first' ] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entries']['first'],
			'settings' => [ 'submenu' => true ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$entry = $this->find_element_in_document( $post_id, $menu['entries']['first'] );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertCount( 3, array_unique( array_column( $entry['elements'], 'id' ) ) );
		$this->assertArrayNotHasKey( 'hydrateDefaultChildren', $entry['elements'][1] );
		$this->assertContains( 'menu_submenu_layers_added', array_column( $result['results'][0]['warning_details'] ?? [], 'code' ) );
	}

	public function test_update__removes_the_trigger_and_submenu_when_the_submenu_is_turned_off_even_when_locked() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu_with_submenu_entry( $post_id );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entry'],
			'settings' => [ 'submenu' => false ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$entry = $this->find_element_in_document( $post_id, $menu['entry'] );
		$this->assertSame( [ 'e-menu-item' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
	}

	public function test_update__leaves_an_existing_submenu_alone_when_locked() {
		// Arrange
		$this->act_as_admin();
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', '__return_true' );
		$post_id = $this->create_real_document();
		$menu = $this->given_menu_with_submenu_entry( $post_id );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $menu['entry'],
			'editor_settings' => [ 'name' => 'Renamed' ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertArrayNotHasKey( 'omitted', $result['results'][0] );
		$entry = $this->find_element_in_document( $post_id, $menu['entry'] );
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertTrue( $entry['settings']['submenu']['value'] );
	}

	private function given_menu_with_submenu_entry( int $post_id ): array {
		$ids = [
			'entry' => $this->random_element_id(),
			'trigger' => $this->random_element_id(),
			'submenu' => $this->random_element_id(),
		];

		$this->write_raw_elements( $post_id, [
			$this->element( $this->random_element_id(), 'e-menu', [], [
				$this->element( $this->random_element_id(), 'e-menu-items', [], [
					$this->element( $ids['entry'], 'e-menu-entry', [ 'submenu' => [ '$$type' => 'boolean', 'value' => true ] ], [
						$this->element( $this->random_element_id(), 'e-menu-item' ),
						$this->element( $ids['trigger'], 'e-menu-submenu-trigger' ),
						$this->element( $ids['submenu'], 'e-menu-submenu' ),
					] ),
				] ),
				$this->element( $this->random_element_id(), 'e-menu-toggle', [], [
					$this->element( $this->random_element_id(), 'e-menu-toggle-closed' ),
					$this->element( $this->random_element_id(), 'e-menu-toggle-open' ),
				] ),
			] ),
		] );

		return $ids;
	}

	public function menu_enum_settings(): array {
		return [
			'collapse breakpoint' => [ 'collapse-breakpoint', 'mobile, tablet, desktop, and none' ],
			'open submenus on' => [ 'open-submenus-on', 'click and hover' ],
			'collapsed submenus' => [ 'collapsed-submenus', 'one-per-level and multiple' ],
			'collapsed position' => [ 'collapsed-position', 'overlay and in-flow' ],
		];
	}

	/**
	 * @dataProvider menu_enum_settings
	 */
	public function test_update__skips_a_menu_enum_setting_outside_its_options_and_lists_the_valid_values( string $setting, string $valid_values ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ids = $this->given_menu( $post_id, [ 'home' ] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $ids['menu'],
			'settings' => [ $setting => 'not-an-option' ],
		] );

		// Assert
		$warnings = $result['results'][0]['warnings'] ?? [];
		$this->assertCount( 1, $warnings );
		$this->assertStringContainsString( $setting . ' is not one of', $warnings[0] );
		$this->assertStringContainsString( $valid_values, $warnings[0] );
		$this->assertArrayNotHasKey( $setting, $this->find_element_in_document( $post_id, $ids['menu'] )['settings'] ?? [] );
	}

	public function test_update__rejects_writing_a_breakpoint_that_is_not_active() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ids = $this->given_menu( $post_id, [ 'home' ] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $ids['menu'],
			'settings' => [ 'collapse-breakpoint' => 'laptop' ],
		] );

		// Assert
		$warnings = $result['results'][0]['warnings'] ?? [];
		$this->assertCount( 1, $warnings );
		$this->assertStringContainsString( 'collapse-breakpoint is not one of mobile, tablet, desktop, and none', $warnings[0] );
		$this->assertArrayNotHasKey( 'collapse-breakpoint', $this->find_element_in_document( $post_id, $ids['menu'] )['settings'] ?? [] );
	}

	public function test_update__keeps_a_stored_inactive_breakpoint_when_another_menu_setting_changes() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ids = $this->given_menu( $post_id, [ 'home' ] );
		$this->store_settings_raw( $post_id, $ids['menu'], [ 'collapse-breakpoint' => [ '$$type' => 'string', 'value' => 'laptop' ] ] );

		// Act
		$result = $this->run_operation( $post_id, [
			'action' => 'update',
			'element_id' => $ids['menu'],
			'settings' => [ 'open-submenus-on' => 'hover' ],
		] );

		// Assert
		$this->assertOkOperation( $result, 0 );
		$this->assertSame( [], $result['results'][0]['warnings'] ?? [] );
		$settings = $this->find_element_in_document( $post_id, $ids['menu'] )['settings'];
		$this->assertSame( [ '$$type' => 'string', 'value' => 'laptop' ], $settings['collapse-breakpoint'] );
		$this->assertSame( [ '$$type' => 'string', 'value' => 'hover' ], $settings['open-submenus-on'] );
	}

	private function store_settings_raw( int $post_id, string $id, array $settings ): void {
		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();

		$this->write_raw_elements( $post_id, $this->merge_settings_into_tree( $elements, $id, $settings ) );
	}

	private function merge_settings_into_tree( array $tree, string $id, array $settings ): array {
		foreach ( $tree as $index => $node ) {
			if ( ( $node['id'] ?? null ) === $id ) {
				$tree[ $index ]['settings'] = array_merge( $node['settings'] ?? [], $settings );

				return $tree;
			}

			if ( ! empty( $node['elements'] ) ) {
				$tree[ $index ]['elements'] = $this->merge_settings_into_tree( $node['elements'], $id, $settings );
			}
		}

		return $tree;
	}

	private function given_menu( int $post_id, array $entry_names, bool $append = false ): array {
		$ids = [
			'menu' => $this->random_element_id(),
			'items' => $this->random_element_id(),
			'toggle' => $this->random_element_id(),
			'closed' => $this->random_element_id(),
			'open' => $this->random_element_id(),
			'entries' => [],
			'entry_items' => [],
		];
		$entries = [];

		foreach ( $entry_names as $name ) {
			$ids['entries'][ $name ] = $this->random_element_id();
			$ids['entry_items'][ $name ] = $this->random_element_id();
			$ids[ 'item_' . $name ] = $ids['entry_items'][ $name ];
			$entries[] = $this->element( $ids['entries'][ $name ], 'e-menu-entry', [], [
				$this->element( $ids['entry_items'][ $name ], 'e-menu-item' ),
			] );
		}

		$menu_node = [
			$this->element( $ids['menu'], 'e-menu', [], [
				$this->element( $ids['items'], 'e-menu-items', [], $entries ),
				$this->element( $ids['toggle'], 'e-menu-toggle', [], [
					$this->element( $ids['closed'], 'e-menu-toggle-closed' ),
					$this->element( $ids['open'], 'e-menu-toggle-open' ),
				] ),
			] ),
		];

		if ( $append ) {
			$this->append_to_raw_elements( $post_id, $menu_node );
		} else {
			$this->write_raw_elements( $post_id, $menu_node );
		}

		return $ids;
	}

	private function append_to_raw_elements( int $post_id, array $elements ): void {
		$existing = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->write_raw_elements( $post_id, array_merge( $existing, $elements ) );
	}

	private function run_operation( int $post_id, array $operation ) {
		return ( new Manage_Elements_Ability() )->execute( [
			'post_id' => $post_id,
			'operations' => [ $operation ],
		] );
	}

	private function element( string $id, string $type, array $settings = [], array $children = [] ): array {
		return [
			'id' => $id,
			'elType' => $type,
			'settings' => $settings,
			'elements' => $children,
		];
	}

	private function write_raw_elements( int $post_id, array $elements ): void {
		Plugin::$instance->documents->get( $post_id )->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, $elements );
	}

	private function given_linked_container_and_loose_linked_button( int $post_id ): array {
		$container_id = $this->random_element_id();
		$inner_button_id = $this->random_element_id();
		$loose_button_id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $container_id,
				'elType' => 'e-flexbox',
				'settings' => $this->link_settings(),
				'elements' => [
					[
						'id' => $inner_button_id,
						'elType' => 'widget',
						'widgetType' => 'e-button',
						'settings' => [],
						'elements' => [],
					],
				],
			],
			[
				'id' => $loose_button_id,
				'elType' => 'widget',
				'widgetType' => 'e-button',
				'settings' => $this->link_settings(),
				'elements' => [],
			],
		] );

		return [ $container_id, $loose_button_id, $inner_button_id ];
	}

	private function link_settings(): array {
		return [
			'link' => [
				'$$type' => 'link',
				'value' => [
					'destination' => [
						'$$type' => 'url',
						'value' => 'https://example.com',
					],
				],
			],
		];
	}

	private function given_form_with_atom_in_container( int $post_id, string $widget_type ): string {
		$this->given_form_element_registered();

		$form_id = $this->random_element_id();
		$container_id = $this->random_element_id();
		$atom_id = $this->random_element_id();
		$submit_id = $this->random_element_id();

		$this->append_elements_to_document( $post_id, [
			[
				'id' => $form_id,
				'elType' => 'e-form',
				'settings' => [],
				'elements' => [
					[
						'id' => $container_id,
						'elType' => 'e-flexbox',
						'settings' => [],
						'elements' => [
							[
								'id' => $atom_id,
								'elType' => 'widget',
								'widgetType' => $widget_type,
								'settings' => [],
								'elements' => [],
							],
						],
					],
					[
						'id' => $submit_id,
						'elType' => 'widget',
						'widgetType' => 'e-form-submit-button',
						'settings' => [],
						'elements' => [],
					],
				],
			],
		] );

		return $container_id;
	}
}
