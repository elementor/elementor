<?php

namespace Elementor\Testing\Modules\CompositeWidgets\WidgetStyles;

use Elementor\Core\Base\Document;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Post_Widget_Ids;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Post_Widget_Ids extends Elementor_Test_Base {
	const ICON_BUTTON_ID = 'elementor/icon-button';
	const BADGE_ID = 'acme/badge';

	private Post_Widget_Ids $post_widget_ids;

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

	public function test_get__reads_the_cached_list_until_the_post_is_saved() {
		// Arrange.
		$this->post_widget_ids->register_hooks();
		$document = $this->create_document( [ $this->widget_root( self::ICON_BUTTON_ID ) ] );
		$post_id = (string) $document->get_main_id();
		$this->post_widget_ids->get( $post_id );

		$document->update_json_meta( '_elementor_data', [ $this->widget_root( self::BADGE_ID ) ] );

		// Act.
		$before_save = $this->post_widget_ids->get( $post_id );
		do_action( 'elementor/document/after_save', $document, [] );
		$after_save = $this->post_widget_ids->get( $post_id );

		// Assert.
		$this->assertSame( [ self::ICON_BUTTON_ID ], $before_save );
		$this->assertSame( [ self::BADGE_ID ], $after_save );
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
			'id' => wp_generate_password( 7, false ),
			'elType' => 'e-flexbox',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
			'elements' => $children,
		];
	}
}
