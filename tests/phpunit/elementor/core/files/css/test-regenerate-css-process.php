<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Files\CSS;

use Elementor\Core\Base\Document as Document_Base;
use Elementor\Core\Files\CSS\Post as Post_CSS;
use Elementor\Core\Files\CSS\Regenerate_CSS_Process;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Regenerate_CSS_Process extends Elementor_Test_Base {

	private $original_css_print_method;

	public function setUp(): void {
		parent::setUp();

		$this->original_css_print_method = get_option( 'elementor_css_print_method', false );
		update_option( 'elementor_css_print_method', 'external' );
	}

	public function tearDown(): void {
		Plugin::$instance->data_manager_v2->kill_server();

		if ( false === $this->original_css_print_method ) {
			delete_option( 'elementor_css_print_method' );
		} else {
			update_option( 'elementor_css_print_method', $this->original_css_print_method );
		}

		parent::tearDown();
	}

	private function create_testable_process() {
		return new class() extends Regenerate_CSS_Process {
			public $dispatch_count = 0;

			public function dispatch() {
				++$this->dispatch_count;

				return [];
			}

			public function run_task( $item ) {
				return $this->task( $item );
			}

			public function has_queued_items() {
				return ! $this->is_queue_empty();
			}
		};
	}

	private function create_elementor_post_with_styles() {
		$elements_data = [
			[
				'id' => 'sec1',
				'elType' => 'section',
				'settings' => [],
				'elements' => [
					[
						'id' => 'col1',
						'elType' => 'column',
						'settings' => [ '_column_size' => 100 ],
						'elements' => [
							[
								'id' => 'w1',
								'elType' => 'widget',
								'widgetType' => 'heading',
								'settings' => [
									'title' => 'Hello',
									'title_color' => '#ff0000',
								],
							],
						],
					],
				],
			],
		];

		$document = $this->factory()->documents->publish_and_get( [
			'post_type' => 'page',
			'meta_input' => [
				Document_Base::BUILT_WITH_ELEMENTOR_META_KEY => 'builder',
				'_elementor_data' => wp_slash( wp_json_encode( $elements_data ) ),
			],
		] );

		return $document->get_post();
	}

	public function test_task__regenerates_posts_gradually_across_batches() {
		// Arrange.
		$post_1 = $this->create_elementor_post_with_styles();
		$post_2 = $this->create_elementor_post_with_styles();

		delete_post_meta( $post_1->ID, Post_CSS::META_KEY );
		delete_post_meta( $post_2->ID, Post_CSS::META_KEY );

		$css_1 = Post_CSS::create( $post_1->ID );
		$css_2 = Post_CSS::create( $post_2->ID );
		$css_1->delete();
		$css_2->delete();

		$batch_filter = function () {
			return 1;
		};
		add_filter( 'elementor/core/files/regenerate_css/batch_size', $batch_filter );

		$process = $this->create_testable_process();
		$item = [
			'last_post_id' => 0,
			'priority_done' => false,
		];

		// Act.
		$iterations = 0;
		while ( false !== $item && $iterations < 50 ) {
			$item = $process->run_task( $item );
			++$iterations;
		}

		remove_filter( 'elementor/core/files/regenerate_css/batch_size', $batch_filter );

		// Assert.
		$this->assertFalse( $item );
		$this->assertGreaterThan( 1, $iterations );
		$this->assertFileExists( $css_1->get_path() );
		$this->assertFileExists( $css_2->get_path() );
	}

	public function test_task__returns_false_when_css_print_method_is_internal() {
		// Arrange.
		update_option( 'elementor_css_print_method', 'internal' );
		$process = $this->create_testable_process();

		// Act.
		$result = $process->run_task( [
			'last_post_id' => 0,
			'priority_done' => false,
		] );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_task__skips_post_when_css_file_already_exists() {
		// Arrange.
		$post = $this->create_elementor_post_with_styles();
		$css_file = Post_CSS::create( $post->ID );
		$css_file->update();

		$sentinel = '/* sentinel */';
		file_put_contents( $css_file->get_path(), $sentinel );

		$process = $this->create_testable_process();

		// Act.
		$item = [
			'last_post_id' => $post->ID - 1,
			'priority_done' => true,
		];
		$process->run_task( $item );

		// Assert.
		$this->assertSame( $sentinel, file_get_contents( $css_file->get_path() ) );
	}

	public function test_start__replaces_existing_queue_and_dispatches() {
		// Arrange.
		$process = $this->create_testable_process();
		$process->push_to_queue( [ 'last_post_id' => 999 ] )->save();

		// Act.
		$process->start();

		// Assert.
		$this->assertTrue( $process->has_queued_items() );
		$this->assertSame( 1, $process->dispatch_count );

		// Cleanup.
		$process->cancel_process();
	}
}
