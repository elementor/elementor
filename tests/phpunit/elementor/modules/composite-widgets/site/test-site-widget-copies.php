<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Site;

use Elementor\Core\Base\Document;
use Elementor\Modules\CompositeWidgets\Site\Site_Widget_Instances;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Site_Widget_Copies extends Elementor_Test_Base {
	const WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'promo-card-a1b2c3';
	const OTHER_WIDGET_ID = Composite_Widget_Id::SITE_PREFIX . 'promo-card-a1b2c';
	const SCHEDULED_POST_DATE = '2999-01-01 00:00:00';

	/**
	 * @dataProvider post_statuses_provider
	 */
	public function test_has_copies__depends_on_the_post_status( array $post_args, bool $expected ) {
		// Arrange.
		$this->create_post_with_copy( self::WIDGET_ID, $post_args );

		// Act.
		$result = Site_Widget_Instances::has_copies( self::WIDGET_ID );

		// Assert.
		$this->assertSame( $expected, $result );
	}

	public function post_statuses_provider(): array {
		return [
			'a live post' => [ [ 'post_status' => 'publish' ], true ],
			'a draft' => [ [ 'post_status' => 'draft' ], true ],
			'a pending post' => [ [ 'post_status' => 'pending' ], true ],
			'a scheduled post' => [ [ 'post_status' => 'future', 'post_date' => self::SCHEDULED_POST_DATE ], true ],
			'a private post' => [ [ 'post_status' => 'private' ], true ],
			'a trashed post' => [ [ 'post_status' => 'trash' ], false ],
		];
	}

	public function test_has_copies__ignores_a_copy_only_in_a_revision() {
		// Arrange.
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$this->create_post_with_copy( self::WIDGET_ID, [
			'post_type' => 'revision',
			'post_status' => 'inherit',
			'post_parent' => $post_id,
		] );

		// Act.
		$result = Site_Widget_Instances::has_copies( self::WIDGET_ID );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_has_copies__does_not_match_a_widget_whose_id_starts_the_same() {
		// Arrange.
		$this->create_post_with_copy( self::WIDGET_ID, [ 'post_status' => 'publish' ] );

		// Act.
		$result = Site_Widget_Instances::has_copies( self::OTHER_WIDGET_ID );

		// Assert.
		$this->assertFalse( $result );
	}

	public function test_has_copies__matches_data_stored_with_plain_slashes() {
		// Arrange.
		$post_id = $this->factory()->post->create( [ 'post_status' => 'publish' ] );
		$data = wp_json_encode( [ $this->widget_root( self::WIDGET_ID ) ], JSON_UNESCAPED_SLASHES );
		update_post_meta( $post_id, Document::ELEMENTOR_DATA_META_KEY, wp_slash( $data ) );

		// Act.
		$result = Site_Widget_Instances::has_copies( self::WIDGET_ID );

		// Assert.
		$this->assertTrue( $result );
	}

	public function test_has_copies__is_false_without_copies() {
		// Act.
		$result = Site_Widget_Instances::has_copies( self::WIDGET_ID );

		// Assert.
		$this->assertFalse( $result );
	}

	private function create_post_with_copy( string $widget_id, array $post_args ): int {
		$post_id = $this->factory()->post->create( $post_args );
		update_metadata( 'post', $post_id, Document::ELEMENTOR_DATA_META_KEY, wp_slash( wp_json_encode( [ $this->widget_root( $widget_id ) ] ) ) );

		return $post_id;
	}

	private function widget_root( string $widget_id ): array {
		return [
			'id' => 'abc1234',
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
		];
	}
}
