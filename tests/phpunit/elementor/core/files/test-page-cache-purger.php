<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Files;

use Elementor\Core\Files\Page_Cache_Purger;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Page_Cache_Purger extends Elementor_Test_Base {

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

		// Assert
		$this->assertSame( 1, $fired );
		$this->assertNotFalse( has_action( 'shutdown', [ $purger, 'fire_purge_action' ] ) );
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
}
