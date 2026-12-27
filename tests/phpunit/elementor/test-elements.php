<?php
namespace Elementor\Testing;

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Elements_Manager;
use Elementor\Plugin;
use Elementor\Utils;
use ElementorEditorTesting\Elementor_Test_Base;

class Elementor_Test_Elements extends Elementor_Test_Base {

	public function test_getInstance() {
		$this->assertInstanceOf( '\Elementor\Elements_Manager', $this->elementor()->elements_manager );
	}

	public function test_getElements() {
		$this->assertNotEmpty( $this->elementor()->elements_manager->get_element_types() );
	}

	public function test_elementMethods() {
		foreach ( $this->elementor()->elements_manager->get_element_types() as $element ) {
			$this->assertNotEmpty( $element->get_title() );
			$this->assertNotEmpty( $element->get_type() );
			$this->assertNotEmpty( $element->get_name() );
		}
	}

	public function test_registerNUnregisterElement() {
		$element_class = '\Elementor\Element_Column';
		$element_id = 'column';

		$this->assertTrue( $this->elementor()->elements_manager->register_element_type( new $element_class( [ 'id' => $element_id ] ) ) );

		$element = $this->elementor()->elements_manager->get_element_types( $element_id );
		$this->assertInstanceOf( $element_class, $element );

		$this->assertTrue( $this->elementor()->elements_manager->unregister_element_type( $element_id ) );
		$this->assertFalse( $this->elementor()->elements_manager->unregister_element_type( $element_id ) );

		$this->assertNull( $this->elementor()->elements_manager->get_element_types( $element_id ) );

		$this->assertTrue( $this->elementor()->elements_manager->register_element_type( new $element_class( [ 'id' => $element_id ] ) ) );
	}

	public function test_redeclareControl() {
		$this->expect_doing_it_wrong('Elementor\Controls_Manager::add_control_to_stack');

		$element_obj = $this->elementor()->elements_manager->get_element_types( 'section' );

		$control_id = 'test_redeclare_control';
		$element_obj->add_control( $control_id, [ 'section' => 'section_layout' ] );
		$element_obj->add_control( $control_id, [ 'section' => 'section_layout' ] );
		$element_obj->remove_control( $control_id );
	}

	public function test_controlsSelectorsData() {
		foreach ( $this->elementor()->elements_manager->get_element_types() as $element ) {
			foreach ( $element->get_controls() as $control ) {
				if ( empty( $control['selectors'] ) ) {
					continue;
				}

				foreach ( $control['selectors'] as $selector => $css_property ) {
					foreach ( explode( ',', $selector ) as $item ) {
						preg_match( '/\{\{(WRAPPER)|(ID)\}\}/', $item, $matches );

						$this->assertTrue( ! ! $matches );
					}
				}
			}
		}
	}

	public function test_controlsDefaultData() {
		foreach ( $this->elementor()->elements_manager->get_element_types() as $element ) {
			foreach ( $element->get_controls() as $control ) {
				if ( \Elementor\Controls_Manager::SELECT !== $control['type'] ) {
					continue;
				}

				$error_msg = sprintf( 'Element: %1$s, Control: %2$s', $element->get_name(), $control['name'] );

				if ( empty( $control['default'] ) ) {
					$this->assertTrue( isset( $control['options'][''] ), $error_msg );
				} else {
					$flat_options = [];

					if ( isset( $control['groups'] ) ) {
						foreach ( $control['groups'] as $index_or_key => $args_or_label ) {
							if ( is_numeric( $index_or_key ) ) {
								$args = $args_or_label;

								$this->assertTrue( is_array( $args['options'] ), $error_msg );

								foreach ( $args['options'] as $key => $label ) {
									$flat_options[ $key ] = $label;
								}
							} else {
								$key = $index_or_key;
								$label = $args_or_label;
								$flat_options[ $key ] = $label;
							}
						}
					} else {
						$flat_options = $control['options'];
					}

					$this->assertArrayHasKey( $control['default'], $flat_options, $error_msg );
				}
			}
		}
	}

	public function test_promote_category_after__places_category_after_first_matching_candidate() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$manager->add_category( 'test-promote-position', [ 'title' => 'Test' ] );

		// Act
		$this->invoke_promote_category_after( $manager, 'test-promote-position', [
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
		] );

		// Assert
		$keys = array_keys( $manager->get_categories() );
		$atomic_pos = array_search( Elements_Manager::CATEGORY_ATOMIC_ELEMENTS, $keys, true );
		$target_pos = array_search( 'test-promote-position', $keys, true );

		$this->assertSame( $atomic_pos + 1, $target_pos );
	}

	public function test_promote_category_after__uses_first_existing_candidate() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$manager->add_category( 'test-promote-fallback', [ 'title' => 'Test' ] );

		// Act
		$this->invoke_promote_category_after( $manager, 'test-promote-fallback', [
			'non-existent-category',
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
		] );

		// Assert
		$keys = array_keys( $manager->get_categories() );
		$atomic_pos = array_search( Elements_Manager::CATEGORY_ATOMIC_ELEMENTS, $keys, true );
		$target_pos = array_search( 'test-promote-fallback', $keys, true );

		$this->assertSame( $atomic_pos + 1, $target_pos );
	}

	public function test_promote_category_after__does_nothing_when_category_not_registered() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$categories_before = $manager->get_categories();

		// Act
		$this->invoke_promote_category_after( $manager, 'non-existent', [
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
		] );

		// Assert
		$this->assertSame( $categories_before, $manager->get_categories() );
	}

	public function test_promote_category_after__does_nothing_when_no_candidates_match() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$manager->add_category( 'test-promote-no-match', [ 'title' => 'Test' ] );
		$categories_before = $manager->get_categories();

		// Act
		$this->invoke_promote_category_after( $manager, 'test-promote-no-match', [
			'non-existent-a',
			'non-existent-b',
		] );

		// Assert
		$this->assertSame( $categories_before, $manager->get_categories() );
	}

	public function test_promote_category_after__preserves_category_properties() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$properties = [ 'title' => 'My Title', 'icon' => 'eicon-test', 'hideIfEmpty' => false ];
		$manager->add_category( 'test-promote-props', $properties );

		// Act
		$this->invoke_promote_category_after( $manager, 'test-promote-props', [
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
		] );

		// Assert
		$categories = $manager->get_categories();
		$this->assertSame( array_merge( [ 'isAddedCategory' => true ], $properties ), $categories['test-promote-props'] );
	}

	public function test_promote_category_after__places_pro_before_layout() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$this->set_categories( $manager, [
			Elements_Manager::CATEGORY_FAVORITES => [ 'title' => 'Favorites' ],
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS => [ 'title' => 'Atomic Elements' ],
			Elements_Manager::CATEGORY_ATOMIC_FORM => [ 'title' => 'Atomic Form' ],
			Elements_Manager::CATEGORY_ANGIE_WIDGETS => [ 'title' => 'Angie Widgets' ],
			Elements_Manager::CATEGORY_CUSTOM_WIDGETS => [ 'title' => 'Custom Widgets' ],
			'layout' => [ 'title' => 'Layout' ],
			Elements_Manager::CATEGORY_BASIC => [ 'title' => 'Basic' ],
			Elements_Manager::CATEGORY_PRO_ELEMENTS => [ 'title' => 'Pro' ],
		] );

		// Act
		$this->invoke_promote_category_after( $manager, Elements_Manager::CATEGORY_PRO_ELEMENTS, [
			Elements_Manager::CATEGORY_CUSTOM_WIDGETS,
			Elements_Manager::CATEGORY_ANGIE_WIDGETS,
			Elements_Manager::CATEGORY_ATOMIC_FORM,
			Elements_Manager::CATEGORY_ATOMIC_ELEMENTS,
		] );

		// Assert
		$keys = array_keys( $manager->get_categories() );
		$custom_pos = array_search( Elements_Manager::CATEGORY_CUSTOM_WIDGETS, $keys, true );
		$pro_pos = array_search( Elements_Manager::CATEGORY_PRO_ELEMENTS, $keys, true );
		$layout_pos = array_search( 'layout', $keys, true );
		$basic_pos = array_search( Elements_Manager::CATEGORY_BASIC, $keys, true );

		$this->assertGreaterThan( $custom_pos, $pro_pos, 'pro-elements should appear after custom-widgets when V4 is active' );
		$this->assertLessThan( $layout_pos, $pro_pos, 'pro-elements should appear before layout when V4 is active' );
		$this->assertLessThan( $basic_pos, $pro_pos, 'pro-elements should appear before basic when V4 is active' );
	}

	public function test_init_categories__v4_active__promotes_pro_before_layout_for_free_users() {
		if ( Utils::has_pro() ) {
			$this->markTestSkipped( 'Cannot test free user category order when Pro is already active.' );
		}

		// Arrange
		$experiments = Plugin::$instance->experiments;
		$cb          = $this->register_test_widget_categories();
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_ACTIVE );

		$manager = $this->elementor()->elements_manager;
		$this->reset_categories( $manager );

		// Act
		$keys = array_keys( $manager->get_categories() );

		// Cleanup
		remove_action( 'elementor/elements/categories_registered', $cb, 20 );
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_ACTIVE );
		$this->reset_categories( $manager );

		// Assert – pro-elements appears after custom-widgets and before layout for free users
		$custom_pos = array_search( Elements_Manager::CATEGORY_CUSTOM_WIDGETS, $keys, true );
		$pro_pos    = array_search( Elements_Manager::CATEGORY_PRO_ELEMENTS, $keys, true );
		$layout_pos = array_search( 'layout', $keys, true );
		$basic_pos  = array_search( Elements_Manager::CATEGORY_BASIC, $keys, true );

		$this->assertGreaterThan( $custom_pos, $pro_pos, 'pro-elements should appear after custom-widgets when V4 is active' );
		$this->assertLessThan( $layout_pos, $pro_pos, 'pro-elements should appear before layout when V4 is active' );
		$this->assertLessThan( $basic_pos, $pro_pos, 'pro-elements should appear before basic when V4 is active' );
	}

	public function test_init_categories__v4_inactive__promotes_angie_and_custom_widgets_after_basic() {
		// Arrange
		$experiments = Plugin::$instance->experiments;
		$cb          = $this->register_test_widget_categories();
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_INACTIVE );

		$manager = $this->elementor()->elements_manager;
		$this->reset_categories( $manager );

		// Act
		$keys = array_keys( $manager->get_categories() );

		// Cleanup
		remove_action( 'elementor/elements/categories_registered', $cb, 20 );
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_ACTIVE );
		$this->reset_categories( $manager );

		// Assert – both sections land after 'basic' and before 'pro-elements'
		$basic_pos  = array_search( 'basic', $keys, true );
		$angie_pos  = array_search( Elements_Manager::CATEGORY_ANGIE_WIDGETS, $keys, true );
		$custom_pos = array_search( Elements_Manager::CATEGORY_CUSTOM_WIDGETS, $keys, true );
		$pro_pos    = array_search( Elements_Manager::CATEGORY_PRO_ELEMENTS, $keys, true );

		$this->assertGreaterThan( $basic_pos, $angie_pos, 'angie-widgets should appear after basic' );
		$this->assertLessThan( $pro_pos, $angie_pos, 'angie-widgets should appear before pro-elements' );
		$this->assertGreaterThan( $basic_pos, $custom_pos, 'custom-widgets should appear after basic' );
		$this->assertLessThan( $pro_pos, $custom_pos, 'custom-widgets should appear before pro-elements' );
	}

	public function test_init_categories__v4_active__promotes_angie_and_custom_widgets_after_atomic_elements() {
		// Arrange
		$experiments = Plugin::$instance->experiments;
		$cb          = $this->register_test_widget_categories();
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_ACTIVE );

		$manager = $this->elementor()->elements_manager;
		$this->reset_categories( $manager );

		// Act
		$keys = array_keys( $manager->get_categories() );

		// Cleanup
		remove_action( 'elementor/elements/categories_registered', $cb, 20 );
		$experiments->set_feature_default_state( 'e_atomic_elements', Experiments_Manager::STATE_ACTIVE );
		$this->reset_categories( $manager );

		// Assert – angie-widgets lands after atomic-elements and before 'basic'
		$atomic_pos = array_search( Elements_Manager::CATEGORY_ATOMIC_ELEMENTS, $keys, true );
		$angie_pos  = array_search( Elements_Manager::CATEGORY_ANGIE_WIDGETS, $keys, true );
		$basic_pos  = array_search( 'basic', $keys, true );

		$this->assertGreaterThan( $atomic_pos, $angie_pos, 'angie-widgets should appear after atomic-elements when V4 is active' );
		$this->assertLessThan( $basic_pos, $angie_pos, 'angie-widgets should appear before basic when V4 is active' );
	}

	private function invoke_promote_category_after( $manager, string $category_name, array $after_candidates ): void {
		$method = new \ReflectionMethod( $manager, 'promote_category_after' );
		$method->setAccessible( true );
		$method->invoke( $manager, $category_name, $after_candidates );
	}

	private function reset_categories( $manager ): void {
		$prop = new \ReflectionProperty( $manager, 'categories' );
		$prop->setAccessible( true );
		$prop->setValue( $manager, null );
	}

	private function set_categories( $manager, array $categories ): void {
		$prop = new \ReflectionProperty( $manager, 'categories' );
		$prop->setAccessible( true );
		$prop->setValue( $manager, $categories );
	}

	private function register_test_widget_categories(): \Closure {
		$cb = static function ( $mgr ) {
			$mgr->add_category( Elements_Manager::CATEGORY_ANGIE_WIDGETS, [ 'title' => 'Angie Widgets' ] );
			$mgr->add_category( Elements_Manager::CATEGORY_CUSTOM_WIDGETS, [ 'title' => 'Custom Widgets' ] );
		};

		add_action( 'elementor/elements/categories_registered', $cb, 20 );

		return $cb;
	}

	public function test_wordpress_category_is_not_registered() {
		// Arrange
		$manager = $this->elementor()->elements_manager;
		$this->reset_categories( $manager );

		// Act
		$categories = $manager->get_categories();

		// Assert
		$this->assertArrayNotHasKey( Elements_Manager::CATEGORY_WORDPRESS, $categories );
	}

	public function test_addChildWithNonExistentElementType() {
		// Arrange
		$container_data = [
			'id' => 'test-container',
			'elType' => 'container',
		];

		$container = $this->elementor()->elements_manager->create_element_instance( $container_data );

		$non_existent_child_data = [
			'id' => 'test-child',
			'elType' => 'unregistered_element_type',
		];

		// Act
		$result = $container->add_child( $non_existent_child_data );

		// Assert
		$this->assertFalse( $result );
		$this->assertEmpty( $container->get_children() );
	}
}
