<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Compiled_Definitions_Cache extends Elementor_Test_Base {
	const WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'badge';
	const OTHER_WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'card';
	const REMOVED_WIDGET_ID = Composite_Widget_Id::ACME_PREFIX . 'banner';

	private int $builds = 0;

	private int $resets = 0;

	/** @var array<int, string[]> */
	private array $reported_changes = [];

	public function setUp(): void {
		parent::setUp();

		$this->builds = 0;
		$this->reported_changes = [];
		$this->resets = 0;
		remove_all_filters( Definitions_Revision::FILTER );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_RESET_ACTION );
		delete_option( Compiled_Definitions_Cache::OPTION_NAME );

		add_action( Compiled_Definitions_Cache::STYLES_RESET_ACTION, function () {
			++$this->resets;
		} );

		add_action( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION, function ( array $widget_ids ) {
			$this->reported_changes[] = $widget_ids;
		} );
	}

	public function tearDown(): void {
		remove_all_actions( Compiled_Definitions_Cache::STYLES_CHANGED_ACTION );
		remove_all_actions( Compiled_Definitions_Cache::STYLES_RESET_ACTION );

		parent::tearDown();
	}

	public function test_get__reuses_the_stored_definitions_on_the_next_request_without_building_the_registry() {
		// Arrange.
		$this->make_cache()->get();

		// Act.
		$definitions = $this->make_cache()->get();

		// Assert.
		$this->assertSame( 1, $this->builds );
		$this->assertSame( [ self::WIDGET_ID ], array_keys( $definitions ) );
	}

	public function test_get__rebuilds_when_a_provider_moves_the_revision() {
		// Arrange.
		$this->make_cache()->get();
		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'acme' => '2.0.0' ] );

		// Act.
		$this->make_cache()->get();

		// Assert.
		$this->assertSame( 2, $this->builds );
	}

	public function test_get__resets_the_widget_styles_when_there_are_no_previous_definitions_to_compare() {
		// Arrange.
		$cache = $this->make_cache();
		$cache->get();

		// Act.
		$cache->clear();
		$cache->get();

		// Assert.
		$this->assertSame( 2, $this->builds );
		$this->assertSame( 2, $this->resets );
		$this->assertSame( [], $this->reported_changes );
	}

	public function test_get__does_not_reset_when_it_can_compare_with_previous_definitions() {
		// Arrange.
		$this->make_cache()->get();
		$resets_after_first_build = $this->resets;
		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'acme' => '2.0.0' ] );

		// Act.
		$this->make_cache()->get();

		// Assert.
		$this->assertSame( $resets_after_first_build, $this->resets );
	}

	public function test_get__reports_only_the_definitions_whose_style_changed_or_which_are_gone() {
		// Arrange.
		$this->make_cache( [
			self::WIDGET_ID => $this->definition( self::WIDGET_ID, '#111111' ),
			self::OTHER_WIDGET_ID => $this->definition( self::OTHER_WIDGET_ID, '#222222' ),
			self::REMOVED_WIDGET_ID => $this->definition( self::REMOVED_WIDGET_ID, '#333333' ),
		] )->get();
		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'acme' => '2.0.0' ] );

		// Act.
		$this->make_cache( [
			self::WIDGET_ID => $this->definition( self::WIDGET_ID, '#999999' ),
			self::OTHER_WIDGET_ID => $this->definition( self::OTHER_WIDGET_ID, '#222222' ),
		] )->get();

		// Assert.
		$this->assertSame( [ [ self::WIDGET_ID, self::REMOVED_WIDGET_ID ] ], $this->reported_changes );
	}

	public function test_mark_stale__rebuilds_on_the_next_read_and_reports_the_changed_style() {
		// Arrange.
		$this->make_cache( [ self::WIDGET_ID => $this->definition( self::WIDGET_ID, '#111111' ) ] )->get();

		// Act.
		$this->make_cache()->mark_stale();
		$this->make_cache( [ self::WIDGET_ID => $this->definition( self::WIDGET_ID, '#999999' ) ] )->get();

		// Assert.
		$this->assertSame( 2, $this->builds );
		$this->assertSame( [ [ self::WIDGET_ID ] ], $this->reported_changes );
	}

	public function test_revision__changes_when_a_provider_adds_or_drops_its_part() {
		// Arrange.
		$without_provider = Definitions_Revision::get();

		// Act.
		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'site_widgets' => 1 ] );
		$with_provider = Definitions_Revision::get();

		// Assert.
		$this->assertNotSame( $without_provider, $with_provider );
	}

	private function make_cache( ?array $definitions = null ): Compiled_Definitions_Cache {
		return new Compiled_Definitions_Cache( function () use ( $definitions ) {
			++$this->builds;

			return $definitions ?? [ self::WIDGET_ID => [ 'id' => self::WIDGET_ID ] ];
		} );
	}

	private function definition( string $id, string $color ): array {
		return [
			'id' => $id,
			'style' => [
				'defaults' => [
					'root' => [ 'variants' => [ [ 'props' => [ 'color' => $color ] ] ] ],
				],
			],
		];
	}
}
