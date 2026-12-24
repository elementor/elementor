<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Site;

use Elementor\Core\Base\Document;
use Elementor\Modules\CompositeWidgets\Site\Live_Copies_Notifier;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Live_Copies_Notifier extends Elementor_Test_Base {
	const SITE_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'promo-abc123';
	const NESTED_SITE_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'badge-def456';
	const CODE_WIDGET_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';

	/** @var array<array{0: string[], 1: int}> */
	private array $notifications = [];

	private int $copy_count = 0;

	public function setUp(): void {
		parent::setUp();

		$this->notifications = [];
		( new Live_Copies_Notifier() )->register_hooks();
		add_action( Live_Copies_Notifier::ACTION, function ( array $widget_ids, int $post_id ) {
			$this->notifications[] = [ $widget_ids, $post_id ];
		}, 10, 2 );
	}

	public function test_data_written_on_a_published_post__notifies_with_its_site_widget_ids() {
		// Arrange.
		$document = $this->create_document( 'publish' );

		// Act.
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [
			$this->widget_root( self::SITE_WIDGET_ID, [ $this->widget_root( self::NESTED_SITE_WIDGET_ID ) ] ),
			$this->widget_root( self::CODE_WIDGET_ID ),
		] );

		// Assert.
		$this->assertContains(
			[ [ self::NESTED_SITE_WIDGET_ID, self::SITE_WIDGET_ID ], $document->get_main_id() ],
			$this->notifications
		);
	}

	public function test_data_written_on_a_draft__does_not_notify() {
		// Arrange.
		$document = $this->create_document( 'draft' );

		// Act.
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [ $this->widget_root( self::SITE_WIDGET_ID ) ] );

		// Assert.
		$this->assertSame( [], $this->notifications );
	}

	public function test_data_written_on_an_autosave_of_a_published_post__does_not_notify() {
		// Arrange.
		$document = $this->create_document( 'publish' );
		$autosave_id = wp_insert_post( [
			'post_type' => 'revision',
			'post_status' => 'inherit',
			'post_parent' => $document->get_main_id(),
			'post_name' => $document->get_main_id() . '-autosave-v1',
		] );

		// Act.
		update_metadata( 'post', $autosave_id, Document::ELEMENTOR_DATA_META_KEY, wp_slash( wp_json_encode( [ $this->widget_root( self::SITE_WIDGET_ID ) ] ) ) );

		// Assert.
		$this->assertSame( [], $this->notifications );
	}

	public function test_draft_published_without_changes__notifies_with_its_site_widget_ids() {
		// Arrange.
		$document = $this->create_document( 'draft' );
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [ $this->widget_root( self::SITE_WIDGET_ID ) ] );

		// Act.
		wp_update_post( [
			'ID' => $document->get_main_id(),
			'post_status' => 'publish',
		] );

		// Assert.
		$this->assertContains( [ [ self::SITE_WIDGET_ID ], $document->get_main_id() ], $this->notifications );
	}

	public function test_live_post_without_site_widgets__does_not_notify() {
		// Arrange.
		$document = $this->create_document( 'publish' );

		// Act.
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [ $this->widget_root( self::CODE_WIDGET_ID ) ] );

		// Assert.
		$this->assertSame( [], $this->notifications );
	}

	private function create_document( string $status ): Document {
		return $this->factory()->documents->create_and_get( [ 'post_status' => $status ] );
	}

	private function widget_root( string $widget_id, array $children = [] ): array {
		return [
			'id' => 'copy-' . ++$this->copy_count,
			'elType' => 'e-flexbox',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
			'elements' => $children,
		];
	}
}
