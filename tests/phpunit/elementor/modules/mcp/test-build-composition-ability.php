<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Core\Documents_Manager;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Elements_Manager;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Tags_Module;
use Elementor\Modules\AtomicWidgets\Module as Atomic_Widgets_Module;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\GlobalClasses\Global_Class_Post;
use Elementor\Modules\GlobalClasses\Global_Class_Post_Type;
use Elementor\Modules\GlobalClasses\Global_Classes_Labels;
use Elementor\Modules\GlobalClasses\Global_Classes_Order;
use Elementor\Modules\Mcp\Abilities\Build_Composition_Ability;
use Elementor\Modules\Mcp\Abilities\Appliers\V3\Maps\V3_Widget_Map_Registry;
use Elementor\Modules\Mcp\Abilities\Get_Structure_Ability;
use Elementor\Modules\Mcp\Abilities\Utils\Document_Mutation_Links;
use Elementor\Modules\Mcp\Abilities\Utils\Forms_Pro_Features_Discovery;
use Elementor\Modules\Mcp\Module as Mcp_Module;
use Elementor\Modules\Mcp\Utils\Pro_Features_Discovery;
use Elementor\Modules\PageTemplates\Module as Page_Templates_Module;
use Elementor\Modules\Variables\PropTypes\Color_Variable_Prop_Type;
use Elementor\Modules\Variables\Services\Batch_Operations\Batch_Processor;
use Elementor\Modules\Variables\Services\Variables_Service;
use Elementor\Modules\Variables\Storage\Variables_Repository;
use Elementor\Plugin;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Closed_Structure_Factory;
use Elementor\Utils;
use Elementor\Widgets_Manager;
use ElementorEditorTesting\Elementor_Test_Base;
use Mock_Pro_License_API;
use Spatie\Snapshots\MatchesSnapshots;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/fixtures/fake-v3-widget.php';
require_once __DIR__ . '/../composite-widgets/fixtures/closed-structure-factory.php';

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Build_Composition_Ability extends Elementor_Test_Base {
	use MatchesSnapshots;

	private Documents_Manager $original_documents;
	private Widgets_Manager $original_widgets_manager;
	private Elements_Manager $original_elements_manager;

	/**
	 * @var array<string, string>
	 */
	private array $original_experiment_states = [];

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
		foreach ( $this->original_experiment_states as $experiment_name => $default_state ) {
			Plugin::$instance->experiments->set_feature_default_state( $experiment_name, $default_state );
			delete_option( Experiments_Manager::OPTION_PREFIX . $experiment_name );
		}

		remove_all_filters( 'elementor/atomic-widgets/menu/submenu/is_locked' );
		V3_Widget_Map_Registry::reset_instance();
		Plugin::$instance->dynamic_tags->unregister( 'mcp-v3-heading-title' );
		Plugin::$instance->documents = $this->original_documents;
		Plugin::$instance->widgets_manager = $this->original_widgets_manager;
		Plugin::$instance->elements_manager = $this->original_elements_manager;

		global $wp_scripts, $wp_styles;
		$wp_scripts = new \WP_Scripts();
		$wp_styles = new \WP_Styles();

		parent::tearDown();
	}

	public function test_execute__renders_composition() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_kit_color_variable( 'wc26-gold', '#ff0' );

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

		$ability = new Build_Composition_Ability();

		$xml_structure = '<e-flexbox configuration-id="newspaper-section">'
			. '<e-flexbox configuration-id="newspaper-masthead">'
			. '<e-paragraph configuration-id="masthead-eyebrow"/>'
			. '<e-heading configuration-id="newspaper-title"/>'
			. '<e-flexbox configuration-id="masthead-meta">'
			. '<e-paragraph configuration-id="masthead-date"/>'
			. '<e-paragraph configuration-id="masthead-label"/>'
			. '</e-flexbox>'
			. '</e-flexbox>'
			. '<e-flexbox configuration-id="post-card">'
			. '<e-image configuration-id="post-image"/>'
			. '<e-flexbox configuration-id="post-content-area">'
			. '<e-paragraph configuration-id="post-meta-date"/>'
			. '<e-heading configuration-id="post-title-heading"/>'
			. '<e-divider configuration-id="post-rule"/>'
			. '<e-paragraph configuration-id="post-excerpt-text"/>'
			. '</e-flexbox>'
			. '</e-flexbox>'
			. '</e-flexbox>';

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => $xml_structure,
			'element_config' => [
				'newspaper-title' => [
					'title' => 'Daily Herald',
				],
				'post-title-heading' => [
					'title' => [
						'name' => 'post-excerpt',
						'settings' => [ 'length' => '55' ],
					],
				],
			'masthead-eyebrow' => [
				'paragraph' => 'Breaking News',
			],
			'post-image' => [
				'image' => [
					'src' => [
						'url' => 'https://example.com/post-image.jpg',
					],
					'size' => 'full',
				],
			],
		],
		'style' => [
			'newspaper-section' => 'color: var(--wc26-gold);',
			'post-rule' => 'border-top: 1px solid red;',
		],
			'parent_id' => 'document',
			'dry_run' => false,
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $result['root_element_ids'] );
		$this->assertArrayHasKey( 'edit_url', $result );
		$this->assertNotEmpty( $result['edit_url'] );
		$this->assertArrayNotHasKey( 'preview_url', $result );

		if ( Mcp_Module::is_revision_snapshots_active() ) {
			$this->assertIsInt( $result['undo_revision_id'] );
			$this->assertSame(
				Document_Mutation_Links::undo_instructions( $post_id, $result['undo_revision_id'] ),
				$result['llm_instructions']
			);
		} else {
			$this->assertArrayNotHasKey( 'undo_revision_id', $result );
		}

		$rendered = $this->render_root_elements( $post_id );
		$this->assertMatchesSnapshot( $this->normalize_snapshot( $rendered ) );
	}

	private function render_root_elements( int $post_id ): string {
		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$output = '';

		foreach ( $elements as $element_data ) {
			$instance = Plugin::$instance->elements_manager->create_element_instance( $element_data );
			if ( ! $instance ) {
				continue;
			}

			ob_start();
			$instance->print_element();
			$output .= ob_get_clean() . "\n";
		}

		return $output;
	}

	private function given_dynamic_tags( array $tags ): void {
		$module = Dynamic_Tags_Module::fresh();

		$reflection = new \ReflectionClass( $module->registry );
		$tags_prop = $reflection->getProperty( 'tags' );
		$tags_prop->setAccessible( true );
		$tags_prop->setValue( $module->registry, $tags );
	}

	/**
	 * @dataProvider structure_validation_cases
	 */
	public function test_execute__structure_validation( string $xml, string $expected_code ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'xml_structure' => $xml ] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( $expected_code, $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
	}

	public function structure_validation_cases(): array {
		return [
			'invalid xml' => [ '<e-heading>', 'invalid_xml' ],
			'unknown type' => [ '<nonexistent-widget/>', 'elementor_unknown_type' ],
			'invalid child type' => [ '<e-tabs-content-area><e-heading/></e-tabs-content-area>', 'elementor_invalid_child_type' ],
			'leaf widget rejects children' => [ '<e-heading configuration-id="h1"><e-paragraph configuration-id="p1"/></e-heading>', 'elementor_invalid_child_type' ],
			'leaf widget rejects container child' => [ '<e-image configuration-id="i1"><e-flexbox configuration-id="f1"/></e-image>', 'elementor_invalid_child_type' ],
			'multiple duplicate configuration-ids' => [
				'<e-heading configuration-id="dup-a"/><e-heading configuration-id="dup-a"/><e-heading configuration-id="dup-b"/><e-heading configuration-id="dup-b"/>',
				'elementor_duplicate_configuration_id',
			],
			'duplicate configuration-id and invalid child type' => [
				'<e-heading configuration-id="dup"/><e-heading configuration-id="dup"/><e-heading configuration-id="h1"><e-paragraph configuration-id="p1"/></e-heading>',
				'elementor_duplicate_configuration_id',
			],
			'multiple unknown types' => [ '<nonexistent-widget/><another-nonexistent-widget/>', 'elementor_unknown_type' ],
		];
	}

	/**
	 * @dataProvider form_structure_validation_cases
	 */
	public function test_execute__form_structure_validation_with_pro( string $xml, string $expected_code ) {
		if ( ! Utils::has_pro() ) {
			$this->markTestSkipped( 'Form compositions reach structure validation only with Elementor Pro.' );
		}

		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'xml_structure' => $xml ] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( $expected_code, $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
	}

	public function test_execute__removes_link_from_inner_link_and_reports_it_as_omitted() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="outer"><e-button configuration-id="inner"/></e-flexbox>',
			'element_config' => [
				'outer' => [ 'link' => [ 'destination' => 'https://example.com/outer' ] ],
				'inner' => [ 'link' => [ 'destination' => 'https://example.com/inner' ] ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $result['omitted'] );
		$this->assertSame( 'link_removed', $result['omitted'][0]['action'] );
		$this->assertSame( 'inner', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'outer', $result['omitted'][0]['conflicts_with'] );
		$this->assertContains( 'nesting_link_removed', array_column( $result['warning_details'], 'code' ) );

		$outer = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertArrayHasKey( 'link', $outer['settings'] );
		$this->assertArrayNotHasKey( 'link', $outer['elements'][0]['settings'] ?? [] );
	}

	public function test_execute__leaves_out_menu_inside_link_and_keeps_siblings_and_ids_aligned() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="outer"><e-menu configuration-id="menu"/><e-heading configuration-id="heading"/></e-flexbox>',
			'element_config' => [
				'outer' => [ 'link' => [ 'destination' => 'https://example.com/outer' ] ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'element_removed', $result['omitted'][0]['action'] );
		$this->assertSame( 'menu', $result['omitted'][0]['element_id'] );

		$children = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'];
		$this->assertCount( 1, $children );
		$this->assertSame( 'e-heading', $children[0]['widgetType'] );
		$this->assertStringContainsString( 'id="' . $children[0]['id'] . '"', $result['resolved_xml'] );
		$this->assertStringNotContainsString( '<e-menu', $result['resolved_xml'] );
	}

	public function test_execute__leaves_out_block_content_inside_a_heading_container_and_saves_inline_children() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="headline"><e-paragraph configuration-id="before"/><e-divider configuration-id="divider"/><e-div-block configuration-id="words"/></e-flexbox>',
			'element_config' => [
				'headline' => [ 'tag' => 'h2' ],
				'before' => [ 'paragraph' => 'Build sites' ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( [ 'element_removed' ], array_column( $result['omitted'], 'action' ) );
		$this->assertSame( 'divider', $result['omitted'][0]['element_id'] );
		$this->assertStringNotContainsString( '<e-divider', $result['resolved_xml'] );

		$headline = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( 'h2', $headline['settings']['tag']['value'] );
		$this->assertSame( [ 'e-paragraph', 'e-div-block' ], array_map( fn( $child ) => $child['widgetType'] ?? $child['elType'], $headline['elements'] ) );
		$this->assertSame( [ 'span', 'span' ], array_map( fn( $child ) => $child['settings']['tag']['value'] ?? null, $headline['elements'] ) );
	}

	public function test_execute__allows_link_inside_unlinked_container() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="outer"><e-button configuration-id="inner"/></e-flexbox>',
			'element_config' => [
				'inner' => [ 'link' => [ 'destination' => 'https://example.com/inner' ] ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'omitted', $result );
	}

	public function test_execute__keeps_a_valid_menu_untouched() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>' ),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertArrayNotHasKey( 'omitted', $result );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( 'e-menu', $menu['elType'] );
		$this->assertCount( 2, $menu['elements'][0]['elements'] );
	}

	public function test_execute__empty_menu_item_warns() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry><e-menu-item/></e-menu-entry>' ),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertContains( 'menu_item_empty', array_column( $result['warning_details'], 'code' ) );
	}

	public function test_execute__full_menu_keeps_labels_and_styles_and_defaults_label_tag_to_span() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$entries = '<e-menu-entry><e-menu-item><e-paragraph configuration-id="default-label"/></e-menu-item></e-menu-entry>'
			. '<e-menu-entry><e-menu-item><e-paragraph configuration-id="tagged-label"/></e-menu-item></e-menu-entry>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( $entries ),
			'element_config' => [
				'default-label' => [ 'paragraph' => 'Home' ],
				'tagged-label' => [ 'paragraph' => 'About', 'tag' => 'p' ],
			],
			'style' => [ 'default-label' => 'color: red;' ],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$items = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'];
		$default_label = $items[0]['elements'][0]['elements'][0];
		$tagged_label = $items[1]['elements'][0]['elements'][0];
		$this->assertSame( 'span', $default_label['settings']['tag']['value'] );
		$this->assertSame( 'p', $tagged_label['settings']['tag']['value'] );
		$this->assertNotEmpty( $default_label['styles'] );
		$this->assertNotContains( 'menu_item_empty', array_column( $result['warning_details'] ?? [], 'code' ) );
	}

	public function test_execute__unmatched_configuration_id_keys_return_configuration_id_not_found() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="box"/>',
			'element_config' => [ 'missing-config' => [ 'tag' => 'section' ] ],
			'style' => [ 'missing-style' => 'color: red;' ],
			'classes' => [ 'missing-classes' => [ 'any' ] ],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$not_found = array_filter( $result['warning_details'], fn( $warning ) => 'configuration_id_not_found' === $warning['code'] );
		$this->assertSame( [ 'missing-config', 'missing-style', 'missing-classes' ], array_values( array_column( $not_found, 'config_id' ) ) );
	}

	public function test_execute__leaves_out_an_entry_without_an_item_and_keeps_the_others() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry><e-menu-entry configuration-id="broken"/>' ),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'element_removed', $result['omitted'][0]['action'] );
		$this->assertSame( 'e-menu-entry', $result['omitted'][0]['element_type'] );
		$this->assertSame( 'broken', $result['omitted'][0]['element_id'] );
		$this->assertCount( 1, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'] );
		$this->assertStringNotContainsString( 'configuration-id="broken"', $result['resolved_xml'] );
	}

	public function test_execute__leaves_out_a_menu_without_a_toggle_and_keeps_siblings() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$xml = '<e-flexbox><e-menu configuration-id="menu"><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items></e-menu><e-heading/></e-flexbox>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $xml,
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'menu', $result['omitted'][0]['element_id'] );
		$this->assertSame( 'e-menu', $result['omitted'][0]['element_type'] );
		$children = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'];
		$this->assertCount( 1, $children );
		$this->assertSame( 'e-heading', $children[0]['widgetType'] );
		$this->assertStringNotContainsString( '<e-menu', $result['resolved_xml'] );
		$this->assertStringContainsString( 'id="' . $children[0]['id'] . '"', $result['resolved_xml'] );
	}

	public function test_execute__reorders_menu_children_written_in_the_wrong_order_and_warns() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$xml = '<e-menu>' . $this->menu_toggle_xml() . '<e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items></e-menu>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $xml,
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertArrayNotHasKey( 'omitted', $result );
		$this->assertContains( 'menu_structure_reordered', array_column( $result['warning_details'], 'code' ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( [ 'e-menu-items', 'e-menu-toggle' ], array_column( $menu['elements'], 'elType' ) );
	}

	public function test_execute__seeds_the_default_icon_into_an_empty_toggle_state_and_warns() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->register_menu_element_types();

		$ability = new Build_Composition_Ability();
		$xml = '<e-menu><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>'
			. '<e-menu-toggle><e-menu-toggle-closed/><e-menu-toggle-open><e-svg/></e-menu-toggle-open></e-menu-toggle></e-menu>';

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'xml_structure' => $xml ] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertContains( 'menu_toggle_icon_added', array_column( $result['warning_details'], 'code' ) );
		$this->assertStringContainsString( '<e-menu-toggle-closed', $result['resolved_xml'] );
		$this->assertStringContainsString( '<e-svg', $result['resolved_xml'] );

		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$toggle = array_values( array_filter( $menu['elements'], fn( $element ) => 'e-menu-toggle' === $element['elType'] ) )[0];
		$closed = $toggle['elements'][0];
		$this->assertSame( 'e-menu-toggle-closed', $closed['elType'] );
		$this->assertSame( [ 'e-svg' ], array_column( $closed['elements'], 'widgetType' ) );
		$this->assertStringContainsString( 'fa-solid fa-bars', wp_json_encode( $closed['elements'][0]['settings'] ) );
	}

	public function test_execute__seeds_both_states_and_default_icons_into_a_toggle_with_no_children() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->register_menu_element_types();

		$ability = new Build_Composition_Ability();
		$xml = '<e-menu><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items><e-menu-toggle/></e-menu>';

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'xml_structure' => $xml ] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$codes = array_column( $result['warning_details'], 'code' );
		$this->assertContains( 'menu_toggle_icon_added', $codes );
		$this->assertNotContains( 'menu_structure_element_removed', $codes );

		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$toggle = array_values( array_filter( $menu['elements'], fn( $element ) => 'e-menu-toggle' === $element['elType'] ) )[0];
		$this->assertSame( [ 'e-menu-toggle-closed', 'e-menu-toggle-open' ], array_column( $toggle['elements'], 'elType' ) );
		$this->assertSame( [ 'e-svg' ], array_column( $toggle['elements'][0]['elements'], 'widgetType' ) );
		$this->assertSame( [ 'e-svg' ], array_column( $toggle['elements'][1]['elements'], 'widgetType' ) );
	}

	public function test_execute__leaves_out_a_menu_with_no_children() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox><e-menu configuration-id="menu"/><e-heading/></e-flexbox>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'menu', $result['omitted'][0]['element_id'] );
		$this->assertCount( 1, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'] );
	}

	public function test_execute__reports_menu_structure_and_nesting_omissions_together() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="outer"><e-menu configuration-id="menu"/><e-button configuration-id="inner"/></e-flexbox>',
			'element_config' => [
				'outer' => [ 'link' => [ 'destination' => 'https://example.com/outer' ] ],
				'inner' => [ 'link' => [ 'destination' => 'https://example.com/inner' ] ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( [ 'element_removed', 'link_removed' ], array_column( $result['omitted'], 'action' ) );
		$this->assertSame( [ 'menu', 'inner' ], array_column( $result['omitted'], 'element_id' ) );
		$children = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'];
		$this->assertSame( [ 'e-button' ], array_column( $children, 'widgetType' ) );
	}

	/**
	 * @dataProvider submenu_licenses_that_refuse_new_submenus
	 */
	public function test_execute__keeps_the_submenu_off_when_the_license_locks_submenu_creation( string $license ) {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( true );
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry configuration-id="entry">' . $this->menu_item_xml() . '</e-menu-entry><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>' ),
			'element_config' => [ 'entry' => [ 'submenu' => true ] ],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'menu_submenu_refused', $result['omitted'][0]['code'] );
		$this->assertSame( 'setting_reset', $result['omitted'][0]['action'] );
		$this->assertSame( 'entry', $result['omitted'][0]['element_id'] );
		$this->assertStringContainsString( 'Submenu creation is not available on this license', $result['omitted'][0]['reason'] );
		$entries = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'];
		$this->assertCount( 2, $entries );
		$this->assertSame( [ 'e-menu-item' ], array_column( $entries[0]['elements'], 'elType' ) );
		$this->assertFalse( $entries[0]['settings']['submenu']['value'] );
	}

	public function submenu_licenses_that_refuse_new_submenus(): array {
		return [
			'free' => [ 'free' ],
			'pro off' => [ 'pro-off' ],
			'not connected' => [ 'not-connected' ],
		];
	}

	public function test_execute__drops_submenu_elements_when_locked_and_reports_the_license() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( true );
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry configuration-id="entry">' . $this->menu_item_xml() . '<e-menu-submenu-trigger/><e-menu-submenu/></e-menu-entry>' ),
			'element_config' => [ 'entry' => [ 'submenu' => true ] ],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertStringContainsString( 'Submenu creation is not available on this license', $result['pro_features_discovery'][0]['message'] );
		$this->assertSame( 'menu_submenu_refused', $result['omitted'][0]['code'] );
		$entry = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'][0];
		$this->assertSame( [ 'e-menu-item' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertStringNotContainsString( 'e-menu-submenu', $result['resolved_xml'] );
	}

	/**
	 * @dataProvider submenu_licenses_that_allow_new_submenus
	 */
	public function test_execute__adds_the_default_trigger_and_submenu_when_the_submenu_is_on( string $license ) {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( false );
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry configuration-id="entry">' . $this->menu_item_xml() . '</e-menu-entry>' ),
			'element_config' => [ 'entry' => [ 'submenu' => true ] ],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertArrayNotHasKey( 'omitted', $result );
		$this->assertContains( 'menu_submenu_layers_added', array_column( $result['warning_details'], 'code' ) );
		$entry = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'][0];
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $entry['elements'], 'elType' ) );
		$this->assertTrue( $entry['settings']['submenu']['value'] );
		$this->assertMatchesRegularExpression( '/<e-menu-submenu-trigger[^>]* id="[a-z0-9]+"/', $result['resolved_xml'] );
	}

	public function submenu_licenses_that_allow_new_submenus(): array {
		return [
			'expired' => [ 'expired' ],
			'active with the feature' => [ 'active' ],
		];
	}

	public function test_execute__removes_nothing_when_the_submenu_is_off() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( false );
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>' ),
		] );

		// Assert
		$this->assertArrayNotHasKey( 'omitted', $result );
		$entry = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'][0];
		$this->assertSame( [ 'e-menu-item' ], array_column( $entry['elements'], 'elType' ) );
	}

	public function test_execute__builds_a_menu_from_the_documented_structure_without_a_submenu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$entries = '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu configuration-id="menu"><e-menu-items>' . $entries . '</e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>',
			'element_config' => [ 'menu' => [ 'collapse-breakpoint' => 'desktop', 'open-submenus-on' => 'hover', 'collapsed-position' => 'in-flow' ] ],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'omitted', $result );
		$this->assertArrayNotHasKey( 'warnings', $result );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( [ 'e-menu-items', 'e-menu-toggle' ], array_column( $menu['elements'], 'elType' ) );
		$this->assertSame( [ 'e-menu-entry', 'e-menu-entry' ], array_column( $menu['elements'][0]['elements'], 'elType' ) );
		$this->assertSame( 'desktop', $menu['settings']['collapse-breakpoint']['value'] );
		$this->assertSame( 'hover', $menu['settings']['open-submenus-on']['value'] );
		$this->assertSame( 'in-flow', $menu['settings']['collapsed-position']['value'] );
	}

	public function test_execute__builds_a_menu_from_the_documented_structure_with_a_submenu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( false );
		$post_id = $this->create_real_document();
		$entries = '<e-menu-entry configuration-id="products">' . $this->menu_item_xml() . '</e-menu-entry><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu configuration-id="menu"><e-menu-items>' . $entries . '</e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>',
			'element_config' => [
				'menu' => [ 'collapse-breakpoint' => 'none', 'collapsed-submenus' => 'multiple' ],
				'products' => [ 'submenu' => true ],
			],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'omitted', $result );
		$this->assertSame( [ 'menu_submenu_layers_added' ], array_values( array_unique( array_column( $result['warning_details'], 'code' ) ) ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		[ $products, $plain ] = $menu['elements'][0]['elements'];
		$this->assertSame( [ 'e-menu-item', 'e-menu-submenu-trigger', 'e-menu-submenu' ], array_column( $products['elements'], 'elType' ) );
		$this->assertSame( [ 'e-menu-item' ], array_column( $plain['elements'], 'elType' ) );
		$this->assertSame( 'none', $menu['settings']['collapse-breakpoint']['value'] );
		$this->assertSame( 'multiple', $menu['settings']['collapsed-submenus']['value'] );
	}

	public function menu_item_state_cases(): array {
		return [
			'current' => [ 'current', 'e--current' ],
			'current ancestor' => [ 'current-ancestor', 'e--current-ancestor' ],
			'expanded' => [ 'expanded', 'e--expanded' ],
		];
	}

	/**
	 * @dataProvider menu_item_state_cases
	 */
	public function test_execute__stores_a_menu_item_state_block_as_a_state_variant( string $alias, string $stored_state ) {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu><e-menu-items><e-menu-entry><e-menu-item configuration-id="item"><e-paragraph/></e-menu-item></e-menu-entry></e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>',
			'style' => [ 'item' => 'color: #111111; &:' . $alias . ' { color: #ff0000; }' ],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'warnings', $result );
		$item = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0]['elements'][0]['elements'][0];
		$states = [];

		foreach ( $item['styles'] as $style ) {
			$states = array_merge( $states, array_column( array_column( $style['variants'], 'meta' ), 'state' ) );
		}

		$this->assertContains( $stored_state, $states );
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
	public function test_execute__skips_a_menu_enum_setting_outside_its_options_and_lists_the_valid_values( string $setting, ?string $valid_values ) {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu configuration-id="menu"><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>',
			'element_config' => [ 'menu' => [ $setting => 'not-an-option' ] ],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $result['warnings'] );
		$this->assertStringContainsString( $setting . ' is not one of', $result['warnings'][0] );
		$this->assertStringContainsString( $valid_values, $result['warnings'][0] );
		$this->assertArrayNotHasKey( $setting, Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['settings'] ?? [] );
	}

	private function given_submenu_lock( bool $is_locked ): void {
		add_filter( 'elementor/atomic-widgets/menu/submenu/is_locked', $is_locked ? '__return_true' : '__return_false' );
	}

	private $original_element_types;
	private $original_menu_experiment_state;

	public function set_up() {
		parent::set_up();

		$this->original_element_types = $this->get_element_types_property()->getValue( Plugin::$instance->elements_manager );
		$this->original_menu_experiment_state = Plugin::$instance->experiments->get_features( Atomic_Widgets_Module::EXPERIMENT_NAV_MENU )['default'];
		Plugin::$instance->experiments->set_feature_default_state( Atomic_Widgets_Module::EXPERIMENT_NAV_MENU, Experiments_Manager::STATE_ACTIVE );
	}

	public function tear_down() {
		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, $this->original_element_types );
		Plugin::$instance->experiments->set_feature_default_state( Atomic_Widgets_Module::EXPERIMENT_NAV_MENU, $this->original_menu_experiment_state );

		parent::tear_down();
	}

	private function get_element_types_property(): \ReflectionProperty {
		$property = new \ReflectionProperty( Plugin::$instance->elements_manager, '_element_types' );
		$property->setAccessible( true );

		return $property;
	}

	private function register_menu_element_types() {
		$this->get_element_types_property()->setValue( Plugin::$instance->elements_manager, null );

		Plugin::$instance->elements_manager->get_element_types();
	}

	private function menu_xml( string $entries ): string {
		return '<e-menu><e-menu-items>' . $entries . '</e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>';
	}

	private function menu_toggle_xml(): string {
		return '<e-menu-toggle><e-menu-toggle-closed><e-svg/></e-menu-toggle-closed><e-menu-toggle-open><e-svg/></e-menu-toggle-open></e-menu-toggle>';
	}

	private function menu_item_xml(): string {
		return '<e-menu-item><e-paragraph/></e-menu-item>';
	}

	public function form_structure_validation_cases(): array {
		return [
			'orphaned form field' => [ '<e-flexbox><e-form-input configuration-id="input-1"/></e-flexbox>', 'elementor_invalid_form_structure' ],
			'form without submit button' => [ '<e-form><e-form-input configuration-id="input-1"/></e-form>', 'elementor_invalid_form_structure' ],
			'empty success message' => [ '<e-form><e-form-submit-button/><e-form-success-message/></e-form>', 'elementor_invalid_form_structure' ],
			'empty error message' => [ '<e-form><e-form-submit-button/><e-form-error-message/></e-form>', 'elementor_invalid_form_structure' ],
			'multiple submit buttons' => [ '<e-form><e-form-submit-button/><e-form-submit-button/></e-form>', 'elementor_invalid_form_structure' ],
			'nested form' => [ '<e-form><e-form-submit-button/><e-form><e-form-submit-button/></e-form></e-form>', 'elementor_invalid_form_structure' ],
		];
	}

	/**
	 * @dataProvider invalid_xml_message_cases
	 */
	public function test_execute__invalid_xml_message_names_the_broken_tag( string $xml, string $expected_message ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'xml_structure' => $xml ] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'invalid_xml', $result->get_error_code() );
		$this->assertStringContainsString( $expected_message, $result->get_error_message() );
		$this->assertStringNotContainsString( 'composition-root', $result->get_error_message() );
	}

	public function invalid_xml_message_cases(): array {
		return [
			'stray closing tag' => [
				'<e-flexbox><e-heading/></e-flexbox></e-flexbox>',
				'Closing tag </e-flexbox> has no matching opening tag.',
			],
			'unclosed tag' => [
				'<e-flexbox><e-heading/>',
				'Element <e-flexbox> is not closed.',
			],
		];
	}

	public function test_execute__dry_run_returns_planned_elements_with_ids_without_saving() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-div-block configuration-id="hero"><e-heading configuration-id="hero-title"></e-heading></e-div-block>',
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['dry_run'] );
		$this->assertCount( 1, $result['root_element_ids'] );
		$this->assertCount( 1, $result['elements'] );

		$root = $result['elements'][0];
		$this->assertSame( $result['root_element_ids'][0], $root['id'] );
		$this->assertNotEmpty( $root['elements'][0]['id'] );
		$this->assertStringContainsString( 'id="' . $root['id'] . '"', $result['resolved_xml'] );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__dry_run_plans_against_the_given_document_elements() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();
		$unsaved_parent = [
			'id' => 'unsaved1',
			'elType' => 'e-div-block',
			'settings' => [],
			'elements' => [
				[
					'id' => 'old1',
					'elType' => 'widget',
					'widgetType' => 'e-heading',
					'settings' => [],
					'elements' => [],
				],
			],
		];

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'parent_id' => 'unsaved1',
			'mode' => 'replace_children',
			'document_elements' => [ $unsaved_parent ],
			'xml_structure' => '<e-heading configuration-id="new-title"></e-heading>',
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertSame( [ 'old1' ], $result['removed_element_ids'] );
		$this->assertSame( 'e-heading', $result['elements'][0]['widgetType'] );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__ignores_document_elements_without_dry_run() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'parent_id' => 'unsaved1',
			'document_elements' => [
				[
					'id' => 'unsaved1',
					'elType' => 'e-div-block',
					'settings' => [],
					'elements' => [],
				],
			],
			'xml_structure' => '<e-heading configuration-id="new-title"></e-heading>',
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__duplicate_configuration_id_is_rejected_on_dry_run() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-heading configuration-id="dup"/><e-heading configuration-id="dup"/>',
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_duplicate_configuration_id', $result->get_error_code() );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	/**
	 * @dataProvider form_pro_features_discovery_cases
	 */
	public function test_execute__form_elements_return_pro_features_discovery_without_pro( string $xml ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'dry_run' => true, 'xml_structure' => $xml ] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( Pro_Features_Discovery::ERROR_CODE, $result->get_error_code() );
		$this->assertSame( \WP_Http::FORBIDDEN, $result->get_error_data()['status'] );
		$this->assertSame( Forms_Pro_Features_Discovery::UPGRADE_URL, $result->get_error_data()['upgrade_url'] );
		$this->assertStringContainsString( '[Upgrade to Pro](' . Forms_Pro_Features_Discovery::UPGRADE_URL . ')', $result->get_error_message() );
		$this->assertStringContainsString( 'Free path:', $result->get_error_message() );
	}

	public function form_pro_features_discovery_cases(): array {
		return [
			'valid form' => [ '<e-form configuration-id="form-1"><e-flexbox configuration-id="row-1"><e-form-input configuration-id="input-1"/></e-flexbox><e-form-submit-button configuration-id="btn-1"/></e-form>' ],
		];
	}

	public function test_execute__skips_pro_elements_and_builds_the_rest_without_pro() {
		// Arrange
		if ( Utils::has_pro() ) {
			$this->markTestSkipped( 'Requires Elementor Pro to be inactive.' );
		}

		$this->act_as_admin();
		Mock_Pro_License_API::set_license_state( false, false );
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();
		$xml = '<e-div-block configuration-id="section"><e-heading configuration-id="title"/><e-form configuration-id="form-1"><e-form-input configuration-id="input-1"/><e-form-submit-button configuration-id="btn-1"/></e-form></e-div-block>';

		// Act
		$result = $ability->execute( [ 'post_id' => $post_id, 'dry_run' => true, 'xml_structure' => $xml ] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertStringContainsString( 'configuration-id="title"', $result['resolved_xml'] );
		$this->assertStringNotContainsString( 'e-form', $result['resolved_xml'] );
		$this->assertCount( 1, $result['pro_features_discovery'] );
		$this->assertSame( Forms_Pro_Features_Discovery::UPGRADE_URL, $result['pro_features_discovery'][0]['upgrade_url'] );
		$this->assertStringContainsString( 'the form was not added', $result['pro_features_discovery'][0]['message'] );
	}

	public function test_execute__omits_pro_features_discovery_without_pro_elements() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-div-block configuration-id="section"><e-heading configuration-id="title"/></e-div-block>',
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertArrayNotHasKey( 'pro_features_discovery', $result );
	}

	/**
	 * @dataProvider input_and_permissions_cases
	 */
	public function test_execute__input_and_permissions_validation( array $input, string $expected_code, ?int $expected_status, ?string $acting_user_role, bool $inject_post_id ) {
		// Arrange
		if ( null !== $acting_user_role ) {
			wp_set_current_user( $this->factory()->user->create( [ 'role' => $acting_user_role ] ) );
		} else {
			$this->act_as_admin();
		}

		$post_id = $this->create_real_document();
		if ( $inject_post_id ) {
			$input['post_id'] = $post_id;
		}

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( $input );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( $expected_code, $result->get_error_code() );
		if ( null !== $expected_status ) {
			$this->assertSame( $expected_status, $result->get_error_data()['status'] );
		}
	}

	public function input_and_permissions_cases(): array {
		return [
			'missing post_id' => [
				[ 'xml_structure' => '<e-heading/>' ],
				'invalid_input',
				\WP_Http::BAD_REQUEST,
				null,
				false,
			],
			'missing xml_structure' => [
				[],
				'invalid_input',
				\WP_Http::BAD_REQUEST,
				null,
				true,
			],
			'forbidden user' => [
				[ 'xml_structure' => '<e-heading/>' ],
				'elementor_forbidden',
				\WP_Http::FORBIDDEN,
				'subscriber',
				true,
			],
		];
	}

	/**
	 * @dataProvider settings_validation_cases
	 */
	public function test_execute__settings_validation( array $element_config, array $expected_message_fragments, string $expected_code ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'element_config' => [ 'h1' => $element_config ],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$warnings = implode( ' ', $result['warnings'] ?? [] );
		foreach ( $expected_message_fragments as $fragment ) {
			$this->assertStringContainsString( $fragment, $warnings );
		}
		$this->assertSame( 'h1', $this->find_warning_by_code( $result, $expected_code )['config_id'] ?? null );
	}

	public function settings_validation_cases(): array {
		return [
			'invalid tag enum' => [
				[ 'tag' => 'h99' ],
				[ 'tag', 'elementor://widgets/schema' ],
				'prop_value_invalid',
			],
			'unresolvable title type' => [
				[
					'title' => [ 'foo' => 'bar' ],
				],
				[ 'title', 'does not match the published schema' ],
				'prop_value_invalid',
			],
		];
	}

	public function test_execute__skips_unsupported_prop_and_warns() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-divider configuration-id="d1"/></e-flexbox>',
			'element_config' => [
				'd1' => [
					'link' => [
						'destination' => 'https://example.com',
					],
				],
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $result['root_element_ids'] );
		$this->assertNotEmpty( $result['warnings'] );

		$warnings = implode( ' ', $result['warnings'] );
		$this->assertStringContainsString( 'link', $warnings );
		$this->assertStringContainsString( 'skipped', $warnings );
		$this->assertStringContainsString( 'e-divider', $warnings );
	}

	/**
	 * @dataProvider dynamic_tag_wrong_settings_cases
	 */
	public function test_execute__dynamic_tag_wrong_settings( array $title_value ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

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

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'element_config' => [
				'h1' => [
					'title' => $title_value,
				],
			],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertSame( 'h1', $this->find_warning_by_code( $result, 'prop_value_invalid' )['config_id'] ?? null );
	}

	public function dynamic_tag_wrong_settings_cases(): array {
		return [
			'unknown tag name' => [
				[ 'name' => 'ghost-tag', 'settings' => [] ],
			],
		];
	}

	public function test_execute__skips_invalid_dynamic_setting_and_builds() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();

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

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="h1"/></e-flexbox>',
			'element_config' => [
				'h1' => [
					'title' => [
						'name' => 'post-excerpt',
						'settings' => [ 'length' => [ 'not', 'a', 'string' ] ],
					],
				],
			],
		] );

		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );
	}

	public function test_execute__invalid_css_breakpoint_in_style_returns_warning() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'style' => [
				'h1' => '@media(--nonexistent) { color: red; }',
			],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$warning = $this->find_warning_by_code( $result, 'css_parse_failed' );
		$this->assertSame( 'h1', $warning['config_id'] ?? null );
		$this->assertStringContainsString( 'nonexistent', $warning['message'] ?? '' );
	}

	public function test_execute__css_string_creates_desktop_variant_with_props() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="h1"/></e-flexbox>',
			'style' => [
				'h1' => 'color: #ff0000;',
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$style    = $this->get_first_local_style( $elements );

		$this->assertSame( 'local', $style['label'] );
		$this->assertCount( 1, $style['variants'] );

		$variant = $style['variants'][0];
		$this->assertSame( 'desktop', $variant['meta']['breakpoint'] );
		$this->assertNull( $variant['meta']['state'] );
		$this->assertArrayHasKey( 'color', $variant['props'] );
	}

	public function test_execute__css_string_with_pseudo_state_creates_hover_variant() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'style' => [
				'h1' => 'color: #ff0000; &:hover { color: #0000ff; }',
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$style    = $this->get_first_local_style( $elements );

		$by_state = array_column( $style['variants'], null, null );
		$states   = array_map( fn( $v ) => $v['meta']['state'], $style['variants'] );

		$this->assertContains( null, $states, 'Expected a base (no-state) variant.' );
		$this->assertContains( 'hover', $states, 'Expected a hover variant.' );
	}

	public function test_execute__css_string_with_breakpoint_creates_breakpoint_variant() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'style' => [
				'h1' => 'font-size: 2rem; @media(--mobile) { font-size: 1.2rem; }',
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );

		$elements    = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$style       = $this->get_first_local_style( $elements );
		$breakpoints = array_map( fn( $v ) => $v['meta']['breakpoint'], $style['variants'] );

		$this->assertContains( 'desktop', $breakpoints, 'Expected a desktop variant.' );
		$this->assertContains( 'mobile', $breakpoints, 'Expected a mobile variant.' );
	}

	public function test_execute__unrecognized_css_property_produces_a_variant() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// `outline` has no dedicated atomic converter — it falls through to custom_css.
		// This test verifies the style is persisted regardless of which bucket it lands in.
		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'style' => [
				'h1' => 'outline: 2px dashed blue;',
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$styles   = $this->find_element_with_styles( $elements )['styles'] ?? [];

		$this->assertNotEmpty( $styles, 'Expected a local style entry on the element.' );

		$style   = reset( $styles );
		$variant = $style['variants'][0] ?? [];

		$this->assertNotEmpty( $variant, 'Expected at least one variant.' );

		$has_content = ! empty( $variant['props'] ) || ! empty( $variant['custom_css'] );
		$this->assertTrue( $has_content, 'Variant must have either props or custom_css.' );
	}

	public function test_execute__box_shadow_none_is_persisted_as_custom_css_when_supported() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$keep_custom_css = fn( $filtered_styles, $original_styles ) => $original_styles;
		add_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css, 10, 2 );

		// Act
		$result = $this->build_card_with_mobile_box_shadow_none( $post_id );
		$mobile = $this->find_mobile_variant( $post_id );
		remove_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertSame( [ 'custom_css_fallback' ], array_column( $result['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( 'box-shadow: none;', $this->warning_messages( $result, 'custom_css_fallback' )[0] );
		$this->assertNotFalse( $mobile, 'Expected a mobile variant.' );
		$this->assertArrayNotHasKey( 'box-shadow', $mobile['props'] );
		$this->assertStringContainsString( 'box-shadow: none', Utils::decode_string( $mobile['custom_css']['raw'] ?? '' ) );
	}

	public function test_execute__warns_when_grid_rows_outnumber_the_rows_children_fill() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-grid configuration-id="menu"><e-heading configuration-id="a"/><e-heading configuration-id="b"/></e-grid>',
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertContains( 'grid_empty_rows', array_column( $result['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( '[menu]', implode( ' ', $result['warnings'] ) );
	}

	public function test_execute__warns_about_an_unknown_variable_reference() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="title"/></e-flexbox>',
			'style' => [ 'title' => 'font-family: var(--qa-nonexistent);' ],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertContains( 'unknown_variable', array_column( $result['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( 'var(--qa-nonexistent)', implode( ' ', $result['warnings'] ) );
	}

	public function test_execute__box_shadow_none_warns_when_custom_css_is_not_supported() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = $this->build_card_with_mobile_box_shadow_none( $post_id );
		$mobile = $this->find_mobile_variant( $post_id );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );

		$warnings = implode( ' ', $result['warnings'] ?? [] );
		$this->assertStringContainsString( '[card]', $warnings );
		$this->assertStringContainsString( 'box-shadow: none;', $warnings );
		$this->assertStringContainsString( 'CSS properties or values are not supported', $warnings );
		$this->assertStringNotContainsStringIgnoringCase( 'custom', $warnings );
		$this->assertEmpty( $mobile['custom_css'] ?? null );
	}

	public function test_execute__unsupported_css_warning_names_only_the_declarations_that_were_not_saved() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result  = $this->build_card_with_style( $post_id, 'color: red; color: var(--not-a-kit-variable);' );
		$desktop = $this->find_variant( $post_id, 'desktop' );
		$unsupported = $this->warning_messages( $result, 'unsupported_css' );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $unsupported );
		$this->assertStringContainsString( '[card]', $unsupported[0] );
		$this->assertStringContainsString( 'var(--not-a-kit-variable)', $unsupported[0] );
		$this->assertStringNotContainsString( 'color: red', $unsupported[0] );
		$this->assertEmpty( $desktop['custom_css'] ?? null );
	}

	public function test_execute__unsupported_css_warning_ignores_custom_css_that_was_not_a_conversion_fallback() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = $this->build_card_with_style( $post_id, 'color: var(--not-a-kit-variable); & > p { color: blue; }' );
		$unsupported = $this->warning_messages( $result, 'unsupported_css' );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $unsupported );
		$this->assertStringContainsString( 'var(--not-a-kit-variable)', $unsupported[0] );
		$this->assertStringNotContainsString( '& > p', $unsupported[0] );
	}

	public function test_execute__no_unsupported_css_warning_when_all_css_is_native() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = $this->build_card_with_style( $post_id, 'color: red; padding: 1rem; @media(--mobile) { order: 2; }' );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'warnings', $result );
	}

	public function test_execute__no_unsupported_css_warning_when_custom_css_is_kept() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$keep_custom_css = fn( $filtered_styles, $original_styles ) => $original_styles;
		add_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css, 10, 2 );

		// Act
		$result  = $this->build_card_with_style( $post_id, 'color: var(--not-a-kit-variable);' );
		$desktop = $this->find_variant( $post_id, 'desktop' );
		remove_filter( 'elementor/atomic_widgets/editor_data/element_styles', $keep_custom_css );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertSame( [ 'unknown_variable' ], array_column( $result['warning_details'] ?? [], 'code' ) );
		$this->assertStringContainsString( 'var(--not-a-kit-variable)', Utils::decode_string( $desktop['custom_css']['raw'] ?? '' ) );
	}

	private function warning_messages( $result, string $code ): array {
		$details = is_array( $result ) ? ( $result['warning_details'] ?? [] ) : [];

		return array_column( array_filter( $details, fn( $warning ) => $code === $warning['code'] ), 'message' );
	}

	private function build_card_with_mobile_box_shadow_none( int $post_id ) {
		return $this->build_card_with_style( $post_id, 'box-shadow: 0 10px 30px black; @media(--mobile) { box-shadow: none; }' );
	}

	private function build_card_with_style( int $post_id, string $css ) {
		return ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="card"/>',
			'style' => [
				'card' => $css,
			],
		] );
	}

	private function find_mobile_variant( int $post_id ) {
		return $this->find_variant( $post_id, 'mobile' );
	}

	private function find_variant( int $post_id, string $breakpoint ) {
		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$styles   = $this->find_element_with_styles( $elements )['styles'] ?? [];
		$style    = reset( $styles );

		return current( array_filter( $style['variants'] ?? [], fn( $v ) => $breakpoint === $v['meta']['breakpoint'] ) );
	}

	public function test_execute__attaches_global_classes_by_label_before_local_styles() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$class_id = $this->given_kit_global_class( 'hero-heading', '#111111' );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="h1"/></e-flexbox>',
			'classes' => [
				'h1' => [ 'hero-heading' ],
			],
			'style' => [
				'h1' => 'font-size: 2rem;',
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$heading = $elements[0]['elements'][0] ?? null;
		$this->assertNotNull( $heading );

		$class_values = $heading['settings']['classes']['value'] ?? [];
		$this->assertContains( $class_id, $class_values );
		$this->assertSame( $class_id, $class_values[0] );
		$this->assertNotEmpty( $heading['styles'] ?? [] );
	}

	public function test_execute__dry_run_attaches_unsaved_editor_global_class_by_label() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		$editor_global_classes = [ 'g-unsaved-hero' => 'hero-heading' ];

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'classes' => [
				'h1' => [ 'hero-heading' ],
			],
			'editor_global_classes' => $editor_global_classes,
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertEmpty( $this->find_warning_by_code( $result, 'unknown_global_class' ) );

		$heading = $this->find_node_by_widget_type( $result['elements'], 'e-heading' );
		$this->assertNotNull( $heading, 'Expected a heading element in the planned tree.' );
		$this->assertContains( 'g-unsaved-hero', $heading['settings']['classes']['value'] ?? [] );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__dry_run_prefers_editor_class_id_when_label_matches_saved_class() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$saved_class_id = $this->given_kit_global_class( 'hero-heading', '#111111' );
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'classes' => [
				'h1' => [ 'hero-heading' ],
			],
			'editor_global_classes' => [ 'g-editor-hero' => 'hero-heading' ],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$this->assertEmpty( $this->find_warning_by_code( $result, 'unknown_global_class' ) );

		$heading = $this->find_node_by_widget_type( $result['elements'], 'e-heading' );
		$this->assertNotNull( $heading, 'Expected a heading element in the planned tree.' );
		$class_values = $heading['settings']['classes']['value'] ?? [];
		$this->assertContains( 'g-editor-hero', $class_values );
		$this->assertNotContains( $saved_class_id, $class_values );
	}

	public function test_execute__ignores_editor_global_classes_without_dry_run() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'classes' => [
				'h1' => [ 'hero-heading' ],
			],
			'editor_global_classes' => [ 'g-unsaved-hero' => 'hero-heading' ],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$warning = $this->find_warning_by_code( $result, 'unknown_global_class' );
		$this->assertNotEmpty( $warning, 'Unsaved editor classes must not resolve when dry_run is false.' );
		$this->assertSame( 'h1', $warning['config_id'] ?? null );
	}

	public function test_execute__unknown_global_class_label_returns_warning() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'classes' => [
				'h1' => [ 'missing-class' ],
			],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['success'] );
		$warning = $this->find_warning_by_code( $result, 'unknown_global_class' );
		$this->assertSame( 'h1', $warning['config_id'] ?? null );
		$this->assertStringContainsString( 'missing-class', $warning['message'] ?? '' );
		$this->assertStringContainsString( 'Available labels', $warning['message'] ?? '' );
		$this->assertStringContainsString( 'elementor/manage-classes', $warning['message'] ?? '' );
	}

	public function test_execute__resolves_global_variable_label_to_id_in_saved_tree() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$variable_id = $this->given_kit_color_variable( 'wc26-gold', '#ff0' );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"><e-heading configuration-id="h1"/></e-flexbox>',
			'style' => [
				'h1' => 'color: var(--wc26-gold);',
			],
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$heading = $elements[0]['elements'][0] ?? null;
		$this->assertNotNull( $heading );

		$style = reset( $heading['styles'] );
		$color_prop = $style['variants'][0]['props']['color'] ?? null;
		$this->assertIsArray( $color_prop );
		$this->assertSame( 'global-color-variable', $color_prop['$$type'] ?? null );
		$this->assertSame( $variable_id, $color_prop['value'] ?? null );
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
						'color' => [
							'$$type' => 'color',
							'value' => $color,
						],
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

	private function given_kit_color_variable( string $label, string $value ): string {
		$kit = Plugin::$instance->kits_manager->get_active_kit();
		$service = new Variables_Service( new Variables_Repository( $kit ), new Batch_Processor() );

		$result = $service->create( [
			'type' => Color_Variable_Prop_Type::get_key(),
			'label' => $label,
			'value' => $value,
		] );

		return $result['variable']['id'];
	}

	private function find_warning_by_code( array $result, string $code ): array {
		foreach ( $result['warning_details'] ?? [] as $warning ) {
			if ( $code === $warning['code'] ) {
				return $warning;
			}
		}

		return [];
	}

	private function find_node_by_widget_type( array $nodes, string $widget_type ): ?array {
		$stack = array_values( $nodes );

		while ( ! empty( $stack ) ) {
			$node = array_shift( $stack );

			if ( ( $node['widgetType'] ?? null ) === $widget_type ) {
				return $node;
			}

			foreach ( $node['elements'] ?? [] as $child ) {
				$stack[] = $child;
			}
		}

		return null;
	}

	private function create_real_document(): int {
		return $this->factory()->create_and_get_custom_post( [ 'post_status' => 'draft' ] )->ID;
	}

	private function normalize_snapshot( string $html ): string {
		$html = preg_replace( '/e-[a-f0-9]+-[a-f0-9]{4}\b/', 'e-{STYLE}', $html );
		$html = preg_replace( '/elementor-element-[a-f0-9]+/', 'elementor-element-{ID}', $html );
		$html = preg_replace( '/data-id="[a-f0-9]+"/', 'data-id="{ID}"', $html );
		$html = preg_replace( '/data-interaction-id="[a-f0-9]+"/', 'data-interaction-id="{ID}"', $html );

		return $html;
	}

	public function test_execute__keeps_the_live_template_when_the_write_is_staged() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'publish' ] )->ID;
		Plugin::$instance->documents->get( $post_id, false )->set_is_built_with_elementor( true );
		update_post_meta( $post_id, '_wp_page_template', Page_Templates_Module::TEMPLATE_CANVAS );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertSame( Page_Templates_Module::TEMPLATE_CANVAS, get_post_meta( $post_id, '_wp_page_template', true ) );
		$this->assertNotFalse( wp_get_post_autosave( $post_id ), 'The write on a live page must be staged in an autosave.' );
	}

	public function test_execute__reports_staged_on_first_write_to_a_published_page() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_published_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['staged'] );
		$this->assertStringStartsWith( 'Change saved to a draft copy.', $result['llm_instructions'] );
		$this->assertStringContainsString( 'elementor/publish-document', $result['llm_instructions'] );
	}

	public function test_execute__reports_not_staged_on_a_draft() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
		] );

		// Assert
		$this->assertFalse( $result['staged'] );
		$this->assertStringNotContainsString( 'draft copy', $result['llm_instructions'] ?? '' );
	}

	/**
	 * @dataProvider dry_run_document_elements_provider
	 */
	public function test_execute__dry_run_does_not_report_staged( bool $with_document_elements ) {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_published_document();
		$ability = new Build_Composition_Ability();
		$ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
		] );
		$input = [
			'post_id' => $post_id,
			'dry_run' => true,
			'xml_structure' => '<e-heading configuration-id="title"/>',
		];

		if ( $with_document_elements ) {
			$input['document_elements'] = [];
		}

		// Act
		$result = $ability->execute( $input );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$this->assertTrue( $result['dry_run'] );
		$this->assertArrayNotHasKey( 'staged', $result );
		$this->assertStringNotContainsString( 'draft copy', $result['llm_instructions'] ?? '' );
	}

	public function dry_run_document_elements_provider(): array {
		return [
			'without document_elements' => [ false ],
			'with document_elements' => [ true ],
		];
	}

	public function test_execute__staged_build_is_visible_to_get_page_structure() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_published_document();

		// Act
		$build = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
		] );
		$structure = ( new Get_Structure_Ability() )->execute( [ 'post_id' => $post_id ] );

		// Assert
		$this->assertIsArray( $structure, is_wp_error( $structure ) ? $structure->get_error_message() : 'unknown' );
		$this->assertTrue( $structure['staged'] );
		$this->assertSame( $build['root_element_ids'], array_column( $structure['elements'], 'id' ) );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id, false )->get_elements_data() );
	}

	/**
	 * Autosave detection requires the autosave's `post_modified_gmt` to be strictly newer than the
	 * main post's, so the main post is backdated.
	 */
	private function create_published_document(): int {
		global $wpdb;

		$post_id = $this->factory()->create_and_get_custom_post( [ 'post_status' => 'publish' ] )->ID;
		Plugin::$instance->documents->get( $post_id, false )->set_is_built_with_elementor( true );

		$wpdb->update( $wpdb->posts, [ 'post_modified_gmt' => gmdate( 'Y-m-d H:i:s', strtotime( '-1 day' ) ) ], [ 'ID' => $post_id ] );
		clean_post_cache( $post_id );

		return $post_id;
	}

	public function test_execute__warns_when_decorative_is_sent_in_element_config() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"><e-div-block configuration-id="glow-blob"/></e-div-block>',
			'element_config' => [
				'glow-blob' => [ 'decorative' => true ],
			],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertSame( 'editor_setting_in_settings', $result['warning_details'][0]['code'] );

		$blob = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0]['elements'][0];
		$this->assertArrayNotHasKey( 'decorative', $blob['editor_settings'] ?? [] );
		$this->assertArrayNotHasKey( 'decorative', $blob['settings'] ?? [] );
	}

	public function test_execute__names_v3_elements_through_settings_title() {
		// Arrange
		$this->act_as_admin();
		$this->given_no_registered_v3_maps();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<container configuration-id="legacy-wrapper"/>',
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$container = $this->find_element_by_callback(
			$elements,
			static fn( array $element ) => 'container' === ( $element['elType'] ?? null )
		);
		$this->assertSame( 'legacy-wrapper', $container['settings']['_title'] ?? null );
		$this->assertArrayNotHasKey( 'title', $container['editor_settings'] ?? [] );
	}

	public function test_execute__rejects_name_in_editor_settings_in_favor_of_configuration_id() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"/>',
			'editor_settings' => [
				'hero' => [ 'name' => 'Other name' ],
			],
		] );

		// Assert
		$this->assertTrue( $result['success'] );
		$this->assertSame( 'editor_setting_not_supported', $result['warning_details'][0]['code'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertSame( 'hero', $elements[0]['editor_settings']['title'] );
	}

	public function test_execute__stores_decorative_editor_setting() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-div-block configuration-id="hero"><e-div-block configuration-id="glow-blob"/></e-div-block>',
			'editor_settings' => [
				'glow-blob' => [ 'decorative' => true ],
			],
			'style' => [
				'glow-blob' => 'width: 240px; height: 240px; border-radius: 50%;',
			],
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'warnings', $result );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$blob = $elements[0]['elements'][0];
		$this->assertTrue( $blob['editor_settings']['decorative'] );
		$this->assertArrayNotHasKey( 'decorative', $blob['settings'] ?? [] );
		$this->assertArrayNotHasKey( 'decorative', $elements[0]['editor_settings'] ?? [] );
	}

	public function test_execute__wraps_direct_document_children_in_single_div_block() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/><e-button configuration-id="cta"/>',
		] );

		// Assert
		$this->assertIsArray( $result );
		$this->assertTrue( $result['success'] );
		$this->assertCount( 1, $result['warnings'] );
		$this->assertStringContainsString( 'e-div-block', $result['warnings'][0] );
		$this->assertStringContainsString( '<e-div-block', $result['resolved_xml'] );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$this->assertSame( 'e-div-block', $elements[0]['elType'] );
		$this->assertCount( 2, $elements[0]['elements'] );
		$this->assertSame( 'e-heading', $elements[0]['elements'][0]['widgetType'] );
		$this->assertSame( 'e-button', $elements[0]['elements'][1]['widgetType'] );
	}

	public function test_execute__mode_omitted_behaves_as_append() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[ 'elType' => 'e-flexbox', 'id' => 'existing-1', 'settings' => [], 'elements' => [] ],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"/>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'removed_element_ids', $result );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$this->assertCount( 2, $elements );
		$this->assertSame( 'existing-1', $elements[0]['id'] );
	}

	public function test_execute__mode_append_preserves_existing_children() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[ 'elType' => 'e-flexbox', 'id' => 'existing-1', 'settings' => [], 'elements' => [] ],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="section"/>',
			'mode' => 'append',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayNotHasKey( 'removed_element_ids', $result );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$this->assertCount( 2, $elements );
		$this->assertSame( 'existing-1', $elements[0]['id'] );
	}

	public function test_execute__keeps_the_first_toggle_of_a_menu_composed_with_two_and_reports_the_second() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$xml = '<e-menu><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>'
			. $this->menu_toggle_xml() . $this->menu_toggle_xml() . '</e-menu>';

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $xml,
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'e-menu-toggle', $result['omitted'][0]['element_type'] );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$toggles = array_filter( $menu['elements'], fn( $child ) => 'e-menu-toggle' === ( $child['elType'] ?? '' ) );
		$this->assertCount( 1, $toggles );
	}

	public function test_execute__replace_children_keeps_valid_replacement_items_of_an_existing_menu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[
				'elType' => 'e-menu',
				'widgetType' => 'e-menu',
				'id' => 'existing-menu',
				'settings' => [],
				'elements' => [
					[ 'elType' => 'e-menu-items', 'widgetType' => 'e-menu-items', 'id' => 'items', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-entry', 'widgetType' => 'e-menu-entry', 'id' => 'entry', 'settings' => [], 'elements' => [
							[ 'elType' => 'e-menu-item', 'widgetType' => 'e-menu-item', 'id' => 'item', 'settings' => [], 'elements' => [] ],
						] ],
					] ],
					[ 'elType' => 'e-menu-toggle', 'widgetType' => 'e-menu-toggle', 'id' => 'toggle', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-toggle-closed', 'widgetType' => 'e-menu-toggle-closed', 'id' => 'closed', 'settings' => [], 'elements' => [] ],
						[ 'elType' => 'e-menu-toggle-open', 'widgetType' => 'e-menu-toggle-open', 'id' => 'open', 'settings' => [], 'elements' => [] ],
					] ],
				],
			],
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => 'existing-menu',
			'mode' => 'replace_children',
			'xml_structure' => '<e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$items = array_filter( $menu['elements'], fn( $child ) => 'e-menu-items' === ( $child['elType'] ?? '' ) );
		$this->assertNotEmpty( $items, 'The replaced Menu lost its e-menu-items.' );
	}

	public function test_execute__replace_children_skips_a_menu_replaced_with_items_only_so_the_toggle_survives() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$menu_id = 'existing-menu';
		$this->given_document_with_elements( $post_id, [
			$this->menu_with_items_and_toggle_raw( $menu_id ),
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => $menu_id,
			'mode' => 'replace_children',
			'xml_structure' => '<e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertCount( 1, array_filter( $menu['elements'], fn( $child ) => 'e-menu-toggle' === ( $child['elType'] ?? '' ) ) );
	}

	public function test_execute__replace_children_keeps_existing_entries_when_every_new_entry_is_dropped() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			$this->menu_with_items_and_toggle_raw( 'existing-menu' ),
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => 'items',
			'mode' => 'replace_children',
			'xml_structure' => '<e-menu-entry></e-menu-entry>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$items = $this->find_entry_in_menu( $post_id, 'items' );
		$this->assertCount( 1, array_filter( $items['elements'], fn( $child ) => 'e-menu-entry' === ( $child['elType'] ?? '' ) ) );
	}

	public function test_execute__replace_children_keeps_the_toggle_states_when_its_only_child_is_invalid() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			$this->menu_with_items_and_toggle_raw( 'existing-menu' ),
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => 'toggle',
			'mode' => 'replace_children',
			'xml_structure' => '<e-menu-toggle-closed></e-menu-toggle-closed>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$toggle = $this->find_entry_in_menu( $post_id, 'toggle' );
		$this->assertCount( 2, $toggle['elements'] );
	}

	public function test_execute__keeps_one_item_when_a_freshly_composed_entry_has_two_items() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . $this->menu_item_xml()
				. '</e-menu-entry></e-menu-items>' . $this->menu_toggle_xml() . '</e-menu>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$entry = $menu['elements'][0]['elements'][0];
		$this->assertCount( 1, array_filter( $entry['elements'], fn( $child ) => 'e-menu-item' === ( $child['elType'] ?? '' ) ) );
	}

	public function test_execute__replace_children_keeps_one_item_when_the_replacement_has_two() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			$this->menu_with_items_and_toggle_raw( 'existing-menu', 'existing-entry' ),
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => 'existing-entry',
			'mode' => 'replace_children',
			'xml_structure' => $this->menu_item_xml() . $this->menu_item_xml(),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$entry = $this->find_entry_in_menu( $post_id, 'existing-entry' );
		$this->assertCount( 1, array_filter( $entry['elements'], fn( $child ) => 'e-menu-item' === ( $child['elType'] ?? '' ) ) );
	}

	public function test_execute__leaves_out_a_second_item_composed_into_an_entry_that_already_has_one() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$entry_id = 'existing-entry';
		$this->given_document_with_elements( $post_id, [
			$this->menu_with_items_and_toggle_raw( 'existing-menu', $entry_id ),
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => $entry_id,
			'xml_structure' => $this->menu_item_xml(),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertNotEmpty( $result['omitted'] );
		$entry = $this->find_entry_in_menu( $post_id, $entry_id );
		$this->assertCount( 1, array_filter( $entry['elements'], fn( $child ) => 'e-menu-item' === ( $child['elType'] ?? '' ) ) );
	}

	public function test_execute__does_not_report_a_default_toggle_icon_when_the_menu_is_left_out() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu><e-menu-items><e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry></e-menu-items>'
				. '<e-menu-toggle><e-menu-toggle-closed/></e-menu-toggle></e-menu>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$codes = array_column( $result['warning_details'] ?? [], 'code' );
		$this->assertNotContains( 'menu_toggle_icon_added', $codes );
		$this->assertSame( 'e-menu', $result['omitted'][0]['element_type'] );
		$this->assertEmpty( Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__saves_the_menu_when_a_submenu_layer_is_left_out() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$this->given_submenu_lock( false );
		$post_id = $this->create_real_document();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => $this->menu_xml( '<e-menu-entry>' . $this->menu_item_xml() . '<e-menu-submenu-trigger/></e-menu-entry>' ),
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$this->assertSame( 'e-menu', $menu['elType'] );
		$this->assertSame( [ 'e-menu-item' ], array_column( $menu['elements'][0]['elements'][0]['elements'], 'elType' ) );
	}

	public function test_execute__drops_an_entry_composed_into_an_existing_submenu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$menu = $this->menu_with_items_and_toggle_raw( 'existing-menu', 'existing-entry' );
		$menu['elements'][0]['elements'][0]['elements'][] = [
			'elType' => 'e-menu-submenu', 'widgetType' => 'e-menu-submenu', 'id' => 'existing-submenu', 'settings' => [], 'elements' => [
				[ 'elType' => 'e-paragraph', 'widgetType' => 'e-paragraph', 'id' => 'existing-link', 'settings' => [], 'elements' => [] ],
			],
		];
		$this->given_document_with_elements( $post_id, [ $menu ] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'parent_id' => 'existing-submenu',
			'xml_structure' => '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( 'menu_structure_element_removed', $result['omitted'][0]['code'] );
		$submenu = $this->find_node_by_id( Plugin::$instance->documents->get( $post_id )->get_elements_data(), 'existing-submenu' );
		$this->assertSame( [ 'e-paragraph' ], array_column( $submenu['elements'], 'elType' ) );
	}

	private function menu_with_items_and_toggle_raw( string $menu_id, ?string $entry_id = null ): array {
		$entry = [ 'elType' => 'e-menu-entry', 'widgetType' => 'e-menu-entry', 'id' => $entry_id ?? 'entry', 'settings' => [], 'elements' => [
			[ 'elType' => 'e-menu-item', 'widgetType' => 'e-menu-item', 'id' => 'item', 'settings' => [], 'elements' => [] ],
		] ];

		return [
			'elType' => 'e-menu',
			'widgetType' => 'e-menu',
			'id' => $menu_id,
			'settings' => [],
			'elements' => [
				[ 'elType' => 'e-menu-items', 'widgetType' => 'e-menu-items', 'id' => 'items', 'settings' => [], 'elements' => [ $entry ] ],
				[ 'elType' => 'e-menu-toggle', 'widgetType' => 'e-menu-toggle', 'id' => 'toggle', 'settings' => [], 'elements' => [
					[ 'elType' => 'e-menu-toggle-closed', 'widgetType' => 'e-menu-toggle-closed', 'id' => 'closed', 'settings' => [], 'elements' => [] ],
					[ 'elType' => 'e-menu-toggle-open', 'widgetType' => 'e-menu-toggle-open', 'id' => 'open', 'settings' => [], 'elements' => [] ],
				] ],
			],
		];
	}

	private function find_entry_in_menu( int $post_id, string $entry_id ): array {
		return $this->find_node_by_id( Plugin::$instance->documents->get( $post_id )->get_elements_data(), $entry_id );
	}

	private function find_node_by_id( array $nodes, string $id ): array {
		foreach ( $nodes as $node ) {
			if ( ( $node['id'] ?? null ) === $id ) {
				return $node;
			}

			$found = $this->find_node_by_id( $node['elements'] ?? [], $id );

			if ( ! empty( $found ) ) {
				return $found;
			}
		}

		return [];
	}

	public function test_execute__leaves_out_a_second_toggle_composed_into_an_existing_menu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[
				'elType' => 'e-menu',
				'widgetType' => 'e-menu',
				'id' => 'existing-menu',
				'settings' => [],
				'elements' => [
					[ 'elType' => 'e-menu-items', 'widgetType' => 'e-menu-items', 'id' => 'items', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-entry', 'widgetType' => 'e-menu-entry', 'id' => 'entry', 'settings' => [], 'elements' => [
							[ 'elType' => 'e-menu-item', 'widgetType' => 'e-menu-item', 'id' => 'item', 'settings' => [], 'elements' => [] ],
						] ],
					] ],
					[ 'elType' => 'e-menu-toggle', 'widgetType' => 'e-menu-toggle', 'id' => 'toggle', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-toggle-closed', 'widgetType' => 'e-menu-toggle-closed', 'id' => 'closed', 'settings' => [], 'elements' => [] ],
						[ 'elType' => 'e-menu-toggle-open', 'widgetType' => 'e-menu-toggle-open', 'id' => 'open', 'settings' => [], 'elements' => [] ],
					] ],
				],
			],
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu-toggle configuration-id="extra"><e-menu-toggle-closed/><e-menu-toggle-open/></e-menu-toggle>',
			'parent_id' => 'existing-menu',
			'mode' => 'append',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertNotEmpty( $result['omitted'] );
		$this->assertSame( 'e-menu-toggle', $result['omitted'][0]['element_type'] );
		$menu = Plugin::$instance->documents->get( $post_id )->get_elements_data()[0];
		$toggles = array_filter( $menu['elements'], fn( $child ) => 'e-menu-toggle' === ( $child['elType'] ?? '' ) );
		$this->assertCount( 1, $toggles );
	}

	public function test_execute__keeps_a_valid_entry_composed_into_an_existing_menu() {
		// Arrange
		$this->act_as_admin();
		$this->register_menu_element_types();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[
				'elType' => 'e-menu',
				'widgetType' => 'e-menu',
				'id' => 'existing-menu',
				'settings' => [],
				'elements' => [
					[ 'elType' => 'e-menu-items', 'widgetType' => 'e-menu-items', 'id' => 'items', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-entry', 'widgetType' => 'e-menu-entry', 'id' => 'entry', 'settings' => [], 'elements' => [
							[ 'elType' => 'e-menu-item', 'widgetType' => 'e-menu-item', 'id' => 'item', 'settings' => [], 'elements' => [] ],
						] ],
					] ],
					[ 'elType' => 'e-menu-toggle', 'widgetType' => 'e-menu-toggle', 'id' => 'toggle', 'settings' => [], 'elements' => [
						[ 'elType' => 'e-menu-toggle-closed', 'widgetType' => 'e-menu-toggle-closed', 'id' => 'closed', 'settings' => [], 'elements' => [] ],
						[ 'elType' => 'e-menu-toggle-open', 'widgetType' => 'e-menu-toggle-open', 'id' => 'open', 'settings' => [], 'elements' => [] ],
					] ],
				],
			],
		] );

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-menu-entry>' . $this->menu_item_xml() . '</e-menu-entry>',
			'parent_id' => 'items',
			'mode' => 'append',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertSame( [], $result['omitted'] ?? [], json_encode( $result['omitted'] ?? [] ) );
	}

	public function test_execute__mode_replace_children_removes_existing_and_inserts_new() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[
				'elType' => 'e-flexbox',
				'id' => 'parent-container',
				'settings' => [],
				'elements' => [
					[ 'elType' => 'e-flexbox', 'id' => 'child-1', 'settings' => [], 'elements' => [] ],
					[ 'elType' => 'e-flexbox', 'id' => 'child-2', 'settings' => [], 'elements' => [] ],
				],
			],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-paragraph configuration-id="p1"/>',
			'parent_id' => 'parent-container',
			'mode' => 'replace_children',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayHasKey( 'removed_element_ids', $result );
		$this->assertSame( [ 'child-1', 'child-2' ], $result['removed_element_ids'] );
		$this->assertCount( 1, $result['root_element_ids'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$parent = $elements[0] ?? null;
		$this->assertNotNull( $parent );
		$this->assertSame( 'parent-container', $parent['id'] );
		$this->assertCount( 1, $parent['elements'] );
		$this->assertSame( 'widget', $parent['elements'][0]['elType'] );
		$this->assertSame( 'e-paragraph', $parent['elements'][0]['widgetType'] );
	}

	public function test_execute__mode_replace_children_with_empty_parent_behaves_as_append() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[
				'elType' => 'e-flexbox',
				'id' => 'empty-parent',
				'settings' => [],
				'elements' => [],
			],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'parent_id' => 'empty-parent',
			'mode' => 'replace_children',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayHasKey( 'removed_element_ids', $result );
		$this->assertSame( [], $result['removed_element_ids'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$parent = $elements[0] ?? null;
		$this->assertNotNull( $parent );
		$this->assertCount( 1, $parent['elements'] );
	}

	public function test_execute__mode_replace_children_on_document_root_wipes_all_elements() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[ 'elType' => 'e-flexbox', 'id' => 'root-1', 'settings' => [], 'elements' => [] ],
			[ 'elType' => 'e-flexbox', 'id' => 'root-2', 'settings' => [], 'elements' => [] ],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-flexbox configuration-id="new-section"><e-heading configuration-id="new-heading"/></e-flexbox>',
			'parent_id' => 'document',
			'mode' => 'replace_children',
		] );

		// Assert
		$this->assertIsArray( $result, 'Expected success array but got: ' . ( is_wp_error( $result ) ? $result->get_error_message() : 'unknown' ) );
		$this->assertTrue( $result['success'] );
		$this->assertArrayHasKey( 'removed_element_ids', $result );
		$this->assertSame( [ 'root-1', 'root-2' ], $result['removed_element_ids'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$this->assertCount( 1, $elements );
		$this->assertSame( 'e-flexbox', $elements[0]['elType'] );
		$this->assertSame( 'e-heading', $elements[0]['elements'][0]['widgetType'] );
	}

	public function test_execute__mode_replace_children_with_nonexistent_parent_returns_error() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, [
			[ 'elType' => 'e-flexbox', 'id' => 'existing-1', 'settings' => [], 'elements' => [] ],
		] );

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'parent_id' => 'nonexistent-parent',
			'mode' => 'replace_children',
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_not_found', $result->get_error_code() );
		$this->assertSame( \WP_Http::NOT_FOUND, $result->get_error_data()['status'] );

		$document = Plugin::$instance->documents->get( $post_id );
		$elements = $document->get_elements_data();
		$this->assertCount( 1, $elements );
		$this->assertSame( 'existing-1', $elements[0]['id'] );
	}

	public function test_execute__invalid_mode_returns_error() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();

		$ability = new Build_Composition_Ability();

		// Act
		$result = $ability->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="h1"/>',
			'mode' => 'invalid_mode',
		] );

		// Assert
		$this->assertWPError( $result );
		$this->assertSame( 'invalid_input', $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
		$this->assertStringContainsString( 'invalid_mode', $result->get_error_message() );
		$this->assertStringContainsString( 'append', $result->get_error_message() );
		$this->assertStringContainsString( 'replace_children', $result->get_error_message() );
	}

	public function test_execute__rejects_v3_widget_without_a_map() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$this->given_no_registered_v3_maps();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<nav-menu configuration-id="m1"/>',
			'element_config' => [
				'm1' => [ 'menu' => '3' ],
			],
		] );

		// Assert
		$this->assertInstanceOf( \WP_Error::class, $result );
		$this->assertStringContainsString( 'legacy V3 widget', $result->get_error_message() );
		$this->assertSame( [], Plugin::$instance->documents->get( $post_id )->get_elements_data() );
	}

	public function test_execute__does_not_map_v3_container_styles() {
		// Arrange
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_no_registered_v3_maps();

		// Act
		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<container configuration-id="c1"/>',
			'style' => [
				'c1' => 'background-color: #ff0000;',
			],
		] );

		// Assert
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );
		$container = $this->find_element_by_callback(
			Plugin::$instance->documents->get( $post_id )->get_elements_data(),
			static fn( array $element ) => 'container' === ( $element['elType'] ?? null )
		);
		$this->assertNotNull( $container );
		$this->assertArrayNotHasKey( 'background_color', $container['settings'] ?? [] );
	}

	public function test_execute__mapped_v3_widget_classes_are_written_to_css_classes() {
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_fake_v3_widget_registered( 'nav-menu' );
		$this->given_kit_global_class( 'hero-menu', '#111111' );

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<nav-menu configuration-id="m1"/>',
			'classes' => [
				'm1' => [ 'hero-menu' ],
			],
		] );

		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$nav = $this->find_element_by_widget_type( $elements, 'nav-menu' );
		$this->assertNotNull( $nav );
		$this->assertSame( 'hero-menu', $nav['settings']['_css_classes'] ?? null );
		$this->assertArrayNotHasKey( 'classes', $nav['settings'] );
	}

	public function test_execute__mapped_v3_widget_style_falls_back_to_custom_css_when_pro_active() {
		if ( ! \Elementor\Utils::has_pro() ) {
			$this->markTestSkipped( 'Requires Elementor Pro for custom_css bridge.' );
		}

		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_fake_v3_widget_registered( 'nav-menu' );

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<nav-menu configuration-id="m1"/>',
			'style' => [
				'm1' => 'filter: blur(2px);',
			],
		] );

		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : 'unknown' );

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$nav = $this->find_element_by_widget_type( $elements, 'nav-menu' );
		$this->assertNotNull( $nav );
		$this->assertSame( 'selector { filter: blur(2px); }', $nav['settings']['custom_css'] ?? null );
	}

	public function test_execute__mapped_v3_widget_style_warns_when_pro_missing() {
		if ( \Elementor\Utils::has_pro() ) {
			$this->markTestSkipped( 'Applies only when Pro is inactive.' );
		}

		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_fake_v3_widget_registered( 'nav-menu' );

		$result = ( new Build_Composition_Ability() )->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<nav-menu configuration-id="m1"/>',
			'style' => [
				'm1' => 'filter: blur(2px);',
			],
		] );

		$this->assertIsArray( $result );
		$this->assertNotEmpty( $result['warnings'] ?? [] );
		$this->assertTrue(
			(bool) array_filter(
				$result['warnings'],
				static fn( $warning ) => false !== strpos( (string) $warning, 'Elementor Pro' )
			)
		);

		$elements = Plugin::$instance->documents->get( $post_id )->get_elements_data();
		$nav = $this->find_element_by_widget_type( $elements, 'nav-menu' );
		$this->assertNotNull( $nav );
		$this->assertArrayNotHasKey( 'custom_css', $nav['settings'] );
	}

	private function get_first_local_style( array $elements ): array {
		$element = $this->find_element_with_styles( $elements );
		$this->assertNotEmpty( $element['styles'] ?? [], 'Expected a local style entry on the element.' );

		return reset( $element['styles'] );
	}

	private function find_element_with_styles( array $elements ): array {
		$found = $this->find_element_by_callback(
			$elements,
			static fn( array $element ) => ! empty( $element['styles'] )
		);
		$this->assertNotNull( $found, 'Expected an element with local styles.' );

		return $found;
	}

	private function find_element_by_widget_type( array $elements, string $widget_type ): ?array {
		return $this->find_element_by_callback(
			$elements,
			static fn( array $element ) => ( $element['widgetType'] ?? null ) === $widget_type
		);
	}

	private function find_element_by_callback( array $elements, callable $matcher ): ?array {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( $matcher( $element ) ) {
				return $element;
			}

			$children = $element['elements'] ?? [];
			if ( is_array( $children ) && ! empty( $children ) ) {
				$found = $this->find_element_by_callback( $children, $matcher );
				if ( null !== $found ) {
					return $found;
				}
			}
		}

		return null;
	}

	private function given_fake_v3_widget_registered( string $type ): void {
		Plugin::$instance->widgets_manager->register( Fake_V3_Widget_Factory::create( $type ) );
	}

	private function given_no_registered_v3_maps(): void {
		$this->set_experiment_state( Atomic_Widgets_Module::EXPERIMENT_NAME, Experiments_Manager::STATE_ACTIVE );
		V3_Widget_Map_Registry::set_instance( V3_Widget_Map_Registry::create_default( [] ) );
	}

	private function set_experiment_state( string $experiment_name, string $state ): void {
		if ( ! array_key_exists( $experiment_name, $this->original_experiment_states ) ) {
			$features = Plugin::$instance->experiments->get_features( $experiment_name );

			$this->original_experiment_states[ $experiment_name ] = $features['default'] ?? Experiments_Manager::STATE_DEFAULT;
		}

		Plugin::$instance->experiments->set_feature_default_state( $experiment_name, $state );
		delete_option( Experiments_Manager::OPTION_PREFIX . $experiment_name );
		V3_Widget_Map_Registry::reset_instance();
	}

	/**
	 * @dataProvider closed_parent_mode_provider
	 */
	public function test_execute__rejects_inserting_inside_a_widget( string $mode ) {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, $this->widget_with_slot_elements() );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="extra"/>',
			'parent_id' => 'widget-root',
			'mode' => $mode,
		] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'elementor_widget_structure_closed', $result->get_error_code() );
		$this->assertSame( \WP_Http::BAD_REQUEST, $result->get_error_data()['status'] );
	}

	public function closed_parent_mode_provider(): array {
		return [
			'append' => [ 'append' ],
			'replace children' => [ 'replace_children' ],
		];
	}

	public function test_execute__allows_inserting_into_a_widget_slot() {
		// Arrange.
		$this->act_as_admin();
		$post_id = $this->create_real_document();
		$this->given_document_with_elements( $post_id, $this->widget_with_slot_elements() );

		// Act.
		$result = $this->make_ability_with_closed_structure()->execute( [
			'post_id' => $post_id,
			'xml_structure' => '<e-heading configuration-id="extra"/>',
			'parent_id' => 'widget-slot',
		] );

		// Assert.
		$this->assertIsArray( $result, is_wp_error( $result ) ? $result->get_error_message() : '' );
		$this->assertTrue( $result['success'] );
	}

	private function make_ability_with_closed_structure(): Build_Composition_Ability {
		return new Build_Composition_Ability( null, Closed_Structure_Factory::make() );
	}

	private function widget_with_slot_elements(): array {
		return [
			[
				'id' => 'widget-root',
				'elType' => 'e-flexbox',
				'settings' => [],
				'part' => 'root',
				'widget' => [ 'id' => Closed_Structure_Factory::WIDGET_ID, 'version' => 1 ],
				'elements' => [
					[
						'id' => 'widget-slot',
						'elType' => 'e-flexbox',
						'settings' => [],
						'part' => 'content',
						'slot' => true,
						'elements' => [],
					],
				],
			],
		];
	}

	private function given_document_with_elements( int $post_id, array $elements ): void {
		$document = Plugin::$instance->documents->get( $post_id );
		$document->save( [ 'elements' => $elements ] );

		$this->clear_document_cache( $post_id );
	}

	private function clear_document_cache( int $post_id ): void {
		$reflection = new \ReflectionProperty( Plugin::$instance->documents, 'documents' );
		$reflection->setAccessible( true );
		$documents = $reflection->getValue( Plugin::$instance->documents );
		unset( $documents[ $post_id ] );
		$reflection->setValue( Plugin::$instance->documents, $documents );
	}
}
