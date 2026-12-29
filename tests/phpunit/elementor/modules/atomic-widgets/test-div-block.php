<?php

use Elementor\Modules\AtomicWidgets\Elements\Atomic_Menu\Atomic_Menu\Atomic_Menu;
use Elementor\Modules\AtomicWidgets\Elements\Atomic_Paragraph\Atomic_Paragraph;
use Elementor\Modules\AtomicWidgets\Elements\Div_Block\Div_Block;
use Elementor\Modules\Components\Documents\Component as Component_Document;
use Elementor\Modules\Components\Module as Components_Module;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Spatie\Snapshots\MatchesSnapshots;

class Test_Div_Block extends Elementor_Test_Base {
	use MatchesSnapshots;

	protected $instance;

	public function setUp(): void {
		parent::setUp();

		$mock =[
			'id' => 'e8e55a1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [],
			'widgetType' => Div_Block::get_element_type(),
		];

		$this->instance = Plugin::$instance->elements_manager->create_element_instance( $mock );
	}

	public function test__render_div_block(): void {
		// Arrange.
		$mock_child =  [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Paragraph::get_element_type(),
		];

		$this->instance->add_child( $mock_child );

		// Act.
		ob_start();
		$this->instance->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__render_div_block_with_link_control(): void {
		// Arrange.
		$mock_child =  [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Paragraph::get_element_type(),
		];

		$mock_link = [
			'id' => 'e8e55a1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com',
					'target' => '_blank',
					'tag' => 'a',
				],
			],
			'widgetType' => Div_Block::get_element_type(),
		];


		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( $mock_link );
		$widget_instance->add_child( $mock_child );

		// Act.
		ob_start();
		$widget_instance->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function test__render_div_block_with_interactions(): void {
		// Arrange.
		$mock_with_interactions = [
			'id' => 'e8e55a1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [],
			'widgetType' => Div_Block::get_element_type(),
			'interactions' => [
				'version' => 1,
				'items' => [
					[
						'animation' => [
							'animation_type' => 'full-preset',
							'animation_id' => 'load-fade-in--300-0',
						],
					],
				],
			],
		];
		$mock_child = [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Paragraph::get_element_type(),
		];
		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( $mock_with_interactions );
		$widget_instance->add_child( $mock_child );

		// Act.
		ob_start();
		$widget_instance->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
	}

	public function semantic_tags_provider(): array {
		return [
			'main tag' => [ 'main' ],
			'nav tag'  => [ 'nav' ],
		];
	}

	/**
	 * @dataProvider semantic_tags_provider
	 */
	public function test__render_div_block_with_semantic_tag( string $tag ): void {
		// Arrange.
		$mock = [
			'id' => 'e8e55a1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [ 'tag' => $tag ],
			'widgetType' => Div_Block::get_element_type(),
		];

		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( $mock );

		// Act.
		ob_start();
		$widget_instance->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
		$this->assertStringContainsString( "<$tag", $rendered_output );
	}

	public function test__add_child_with_non_existent_widget_type(): void {
		// Arrange.
		$non_existent_widget_data = [
			'id' => 'test-child',
			'elType' => 'widget',
			'widgetType' => 'non_existent_widget_type',
		];

		// Act.
		$result = $this->instance->add_child( $non_existent_widget_data );

		// Assert.
		$this->assertFalse( $result );
		$this->assertEmpty( $this->instance->get_children() );
	}

	public function test__render_div_block_with_action_link(): void {
		// Arrange.
		$mock_child =  [
			'id' => 'e8e55a1',
			'elType' => 'widget',
			'settings' => [],
			'widgetType' => Atomic_Paragraph::get_element_type(),
		];

		$mock_link = [
			'id' => 'e8e55a1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://very.dynamic.content.elementor',
					'target' => '_blank',
					'tag' => 'button',
				],
			],
			'widgetType' => Div_Block::get_element_type(),
		];


		$widget_instance = Plugin::$instance->elements_manager->create_element_instance( $mock_link );
		$widget_instance->add_child( $mock_child );

		// Act.
		ob_start();
		$widget_instance->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesSnapshot( $rendered_output );
		$this->assertStringContainsString( 'data-action-link="https://very.dynamic.content.elementor"', $rendered_output );
		$this->assertStringContainsString( '<button', $rendered_output );
		$this->assertStringNotContainsString( '<a', $rendered_output );
		$this->assertStringNotContainsString( 'href="', $rendered_output );
	}

	public function test__render_div_block_downgrades_outer_anchor_when_child_renders_link(): void {
		// Arrange.
		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-1',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com/outer',
					'target' => '_blank',
					'tag' => 'a',
				],
			],
		] );
		$outer->add_child( [
			'id' => 'inner-p',
			'elType' => 'widget',
			'widgetType' => Atomic_Paragraph::get_element_type(),
			'settings' => [
				'paragraph' => 'Inner Link',
				'link' => [
					'href' => 'https://example.com/inner',
					'tag' => 'a',
				],
			],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<div\b/', $rendered_output );
		$this->assertStringNotContainsString( 'https://example.com/outer', $rendered_output );
		$this->assertStringContainsString( 'https://example.com/inner', $rendered_output );
	}

	public function test__render_div_block_downgrades_outer_anchor_when_child_renders_menu_without_links(): void {
		// Arrange.
		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-menu',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com/outer',
					'tag' => 'a',
				],
			],
		] );
		$outer->add_child( [
			'id' => 'menu-1',
			'elType' => Atomic_Menu::get_element_type(),
			'settings' => [],
			'elements' => [],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<div\b/', $rendered_output );
		$this->assertStringNotContainsString( 'https://example.com/outer', $rendered_output );
		$this->assertStringContainsString( 'data-element_type="e-menu"', $rendered_output );
	}

	public function test__render_div_block_downgrades_explicit_anchor_tag_when_child_renders_link(): void {
		// Arrange.
		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-tag-a',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'tag' => 'a',
			],
		] );
		$outer->add_child( [
			'id' => 'inner-p',
			'elType' => 'widget',
			'widgetType' => Atomic_Paragraph::get_element_type(),
			'settings' => [
				'paragraph' => 'Inner Link',
				'link' => [
					'href' => 'https://example.com/inner',
					'tag' => 'a',
				],
			],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<div\b/', $rendered_output );
		$this->assertStringContainsString( 'https://example.com/inner', $rendered_output );
	}

	public function test__render_div_block_keeps_outer_anchor_when_child_has_article_tag(): void {
		// Arrange.
		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-keep',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com/outer',
					'tag' => 'a',
				],
			],
		] );
		$outer->add_child( [
			'id' => 'inner-article',
			'elType' => Div_Block::get_element_type(),
			'settings' => [ 'tag' => 'article' ],
			'elements' => [],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<a\b/', $rendered_output );
		$this->assertStringContainsString( 'https://example.com/outer', $rendered_output );
		$this->assertStringContainsString( '<article', $rendered_output );
	}

	public function test__render_div_block_downgrades_outer_anchor_when_wrapping_component_with_menu(): void {
		// Arrange.
		$this->act_as_admin();
		Plugin::$instance->experiments->set_feature_default_state( Components_Module::EXPERIMENT_NAME, 'active' );
		new Components_Module();

		$component_doc = Plugin::$instance->documents->create(
			Component_Document::get_type(),
			[
				'post_title' => 'Menu Component',
				'post_status' => 'publish',
			]
		);
		$component_doc->save( [
			'elements' => [
				[
					'id' => 'comp-div',
					'elType' => Div_Block::get_element_type(),
					'settings' => [],
					'elements' => [
						[
							'id' => 'comp-menu',
							'elType' => Atomic_Menu::get_element_type(),
							'settings' => [],
							'elements' => [],
						],
					],
				],
			],
		] );

		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-comp',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com/outer',
					'tag' => 'a',
				],
			],
		] );
		$outer->add_child( [
			'id' => 'comp-inst',
			'elType' => 'widget',
			'widgetType' => 'e-component',
			'settings' => [
				'component_instance' => [
					'$$type' => 'component-instance',
					'value' => [
						'component_id' => [
							'$$type' => 'number',
							'value' => $component_doc->get_main_id(),
						],
					],
				],
			],
			'elements' => [],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<div\b/', $rendered_output );
		$this->assertStringNotContainsString( 'https://example.com/outer', $rendered_output );
		$this->assertStringContainsString( 'data-element_type="e-menu"', $rendered_output );
	}

	public function test__render_div_block_downgrades_outer_anchor_when_child_renders_action_link(): void {
		// Arrange.
		$outer = Plugin::$instance->elements_manager->create_element_instance( [
			'id' => 'outer-action-link',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://example.com/outer',
					'tag' => 'a',
				],
			],
		] );
		$outer->add_child( [
			'id' => 'inner-action',
			'elType' => Div_Block::get_element_type(),
			'settings' => [
				'link' => [
					'href' => 'https://very.dynamic.content.elementor',
					'target' => '_blank',
					'tag' => 'button',
				],
			],
			'elements' => [],
		] );

		// Act.
		ob_start();
		$outer->print_element();
		$rendered_output = ob_get_clean();

		// Assert.
		$this->assertMatchesRegularExpression( '/^\s*<div\b/', $rendered_output );
		$this->assertStringNotContainsString( 'https://example.com/outer', $rendered_output );
		$this->assertStringContainsString( 'data-action-link="https://very.dynamic.content.elementor"', $rendered_output );
		$this->assertStringContainsString( '<button', $rendered_output );
	}
}
