<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Core\Base\Document;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Post_Widget_Ids;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Post_Widget_Ids extends Elementor_Test_Base {
	const ICON_BUTTON_ID = Composite_Widget_Id::CORE_PREFIX . 'icon-button';
	const BADGE_ID = Composite_Widget_Id::ACME_PREFIX . 'badge';

	private Post_Widget_Ids $post_widget_ids;

	private int $copy_count = 0;

	public function setUp(): void {
		parent::setUp();

		$this->post_widget_ids = new Post_Widget_Ids();
		$this->post_widget_ids->invalidate();
	}

	public function test_get__collects_each_widget_once_including_copies_nested_in_other_copies() {
		// Arrange.
		$document = $this->create_document( [
			$this->widget_root( self::ICON_BUTTON_ID, [
				$this->widget_root( self::BADGE_ID ),
			] ),
			$this->widget_root( self::ICON_BUTTON_ID ),
			[
				'id' => 'plain',
				'elType' => 'e-flexbox',
				'widget' => [ 'id' => 'not a widget id' ],
				'elements' => [],
			],
		] );

		// Act.
		$widget_ids = $this->post_widget_ids->get( (string) $document->get_main_id() );

		// Assert.
		$this->assertEqualsCanonicalizing( [ self::ICON_BUTTON_ID, self::BADGE_ID ], $widget_ids );
		$this->assertCount( 2, $widget_ids );
	}

	public function test_get__reads_the_cached_list_until_the_post_data_changes() {
		// Arrange.
		$this->post_widget_ids->register_hooks();
		$document = $this->create_document( [ $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$post_id = (string) $document->get_main_id();
		$this->post_widget_ids->get( $post_id );

		// Act.
		$unchanged = $this->post_widget_ids->get( $post_id );
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [ $this->widget_root( self::BADGE_ID ) ] );
		$after_change = $this->post_widget_ids->get( $post_id );

		// Assert.
		$this->assertSame( [ self::ICON_BUTTON_ID ], $unchanged );
		$this->assertSame( [ self::BADGE_ID ], $after_change );
	}

	public function test_get__updates_when_the_data_is_copied_from_another_post_like_a_revision_restore() {
		// Arrange.
		$this->post_widget_ids->register_hooks();
		$post = $this->create_document( [ $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$revision = $this->create_document( [ $this->widget_root( self::BADGE_ID ) ] );
		$post_id = (string) $post->get_main_id();
		$this->post_widget_ids->get( $post_id );

		// Act.
		Plugin::$instance->db->copy_elementor_meta( $revision->get_main_id(), $post->get_main_id() );

		// Assert.
		$this->assertSame( [ self::BADGE_ID ], $this->post_widget_ids->get( $post_id ) );
	}

	public function test_get__ignores_writes_to_other_meta_keys() {
		// Arrange.
		foreach ( Post_Widget_Ids::META_ACTIONS as $action ) {
			remove_all_actions( $action );
		}

		$document = $this->create_document( [ $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$post_id = (string) $document->get_main_id();
		$this->post_widget_ids->get( $post_id );
		$document->update_json_meta( Document::ELEMENTOR_DATA_META_KEY, [ $this->widget_root( self::BADGE_ID ) ] );
		$this->post_widget_ids->register_hooks();

		// Act.
		update_post_meta( $document->get_main_id(), '_unrelated_meta', 'x' );

		// Assert.
		$this->assertSame( [ self::ICON_BUTTON_ID ], $this->post_widget_ids->get( $post_id ) );
	}

	public function test_get_for_posts__merges_the_widgets_of_every_post() {
		// Arrange.
		$page = $this->create_document( [ $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$header = $this->create_document( [ $this->widget_root( self::BADGE_ID ), $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$empty = $this->create_document( [] );

		// Act.
		$widget_ids = $this->post_widget_ids->get_for_posts( [ $page->get_main_id(), $header->get_main_id(), $empty->get_main_id() ] );

		// Assert.
		$this->assertSame( [ self::ICON_BUTTON_ID, self::BADGE_ID ], $widget_ids );
	}

	private function create_document( array $elements ): Document {
		$document = $this->factory()->documents->create_and_get( [ 'post_status' => 'publish' ] );
		$document->update_json_meta( '_elementor_data', $elements );

		return $document;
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
