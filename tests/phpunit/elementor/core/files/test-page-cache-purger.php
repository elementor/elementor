<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Files;

use Elementor\Core\Files\Page_Cache_Purger;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Page_Cache_Purger extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();
		delete_transient( Page_Cache_Purger::THROTTLE_TRANSIENT );
	}

	public function tearDown(): void {
		delete_transient( Page_Cache_Purger::THROTTLE_TRANSIENT );
		parent::tearDown();
	}

	public function test_purge__fires_action_once_for_repeated_clears() {
		// Arrange
		$purger = new Page_Cache_Purger();
		$fired = 0;
		add_action( Page_Cache_Purger::ACTION, function () use ( &$fired ) {
			++$fired;
		} );

		// Act
		$purger->purge();
		$purger->purge();
		$purger->fire_purge_action();
		$purger->fire_purge_action();

		// Assert
		$this->assertSame( 1, $fired );
		$this->assertNotFalse( has_action( 'shutdown', [ $purger, 'fire_purge_action' ] ) );
	}

	public function test_fire_purge_action__skips_when_disabled_by_filter() {
		// Arrange
		$purger = new Page_Cache_Purger();
		$fired = 0;
		add_filter( 'elementor/core/files/should_purge_page_cache', '__return_false' );
		add_action( Page_Cache_Purger::ACTION, function () use ( &$fired ) {
			++$fired;
		} );

		// Act
		$purger->fire_purge_action();

		// Assert
		$this->assertSame( 0, $fired );
	}

	public function test_purge_known_plugins__triggers_litespeed_purge() {
		// Arrange
		$purged = false;
		add_action( 'litespeed_purge_all', function () use ( &$purged ) {
			$purged = true;
		} );

		// Act
		( new Page_Cache_Purger() )->purge_known_plugins();

		// Assert
		$this->assertTrue( $purged );
	}

	public function test_purge_known_plugins__catches_throwable_from_third_party_purger() {
		// Arrange
		add_action( 'litespeed_purge_all', function () {
			throw new \RuntimeException( 'Purge failed' );
		} );

		// Act & Assert (no uncaught exception)
		( new Page_Cache_Purger() )->purge_known_plugins();
		$this->assertTrue( true );
	}
}
