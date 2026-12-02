<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\CompositeWidgets\Definitions\Cache\Compiled_Definitions_Cache;
use Elementor\Modules\CompositeWidgets\Definitions\Cache\Definitions_Revision;
use Elementor\Modules\CompositeWidgets\Site\Site_Widgets_Access_Controller;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Compiled_Definitions_Cache extends Elementor_Test_Base {
	const WIDGET_ID = 'acme/badge';

	private int $builds = 0;

	public function setUp(): void {
		parent::setUp();

		$this->builds = 0;
		remove_all_filters( Definitions_Revision::FILTER );
		delete_option( Compiled_Definitions_Cache::OPTION_NAME );
		delete_option( Compiled_Definitions_Cache::STYLES_REVISION_OPTION_NAME );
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

	public function test_get__rebuilds_after_clear() {
		// Arrange.
		$cache = $this->make_cache();
		$cache->get();

		// Act.
		$cache->clear();
		$cache->get();

		// Assert.
		$this->assertSame( 2, $this->builds );
	}

	public function test_revision__changes_with_the_site_widgets_access() {
		// Arrange.
		add_filter( Site_Widgets_Access_Controller::ACCESS_FILTER, fn () => Site_Widgets_Access_Controller::ACCESS_NONE );
		$without_access = Definitions_Revision::get();

		// Act.
		add_filter( Site_Widgets_Access_Controller::ACCESS_FILTER, fn () => Site_Widgets_Access_Controller::ACCESS_ACTIVE, 20 );
		$with_access = Definitions_Revision::get();

		// Assert.
		$this->assertNotSame( $without_access, $with_access );
	}

	public function test_has_styles_revision_changed__is_true_once_per_revision() {
		// Arrange.
		$cache = $this->make_cache();

		// Act.
		$first = $cache->has_styles_revision_changed();
		$second = $cache->has_styles_revision_changed();

		add_filter( Definitions_Revision::FILTER, fn ( array $parts ) => $parts + [ 'acme' => '2.0.0' ] );
		$after_change = $cache->has_styles_revision_changed();

		// Assert.
		$this->assertTrue( $first );
		$this->assertFalse( $second );
		$this->assertTrue( $after_change );
	}

	private function make_cache(): Compiled_Definitions_Cache {
		return new Compiled_Definitions_Cache( function () {
			++$this->builds;

			return [ self::WIDGET_ID => [ 'id' => self::WIDGET_ID ] ];
		} );
	}
}
