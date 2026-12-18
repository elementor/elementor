<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\SiteNavigation;

use ElementorEditorTesting\Elementor_Test_Base;
use Elementor\Modules\SiteNavigation\Module as SiteNavigation;
use Elementor\Plugin;

class Elementor_Test_Module extends Elementor_Test_Base {
	public function setUp(): void {
		parent::setUp();

		remove_all_filters( 'elementor/editor/v2/scripts/env' );
	}

	public function test_construct__does_not_register_the_pages_panel_experiment() {
		// Act.
		new SiteNavigation();

		// Assert.
		$this->assertNull( Plugin::$instance->experiments->get_features( 'pages_panel' ) );

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );
		$this->assertArrayNotHasKey( 'is_pages_panel_active', $env['@elementor/editor-site-navigation'] );
	}

	public function test_can_access_site_content_panel_admin() {
		$this->act_as_admin();
		new SiteNavigation();

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );

		$this->assertTrue( $env['@elementor/editor-site-navigation']['can_access_site_content_panel'] );
	}

	public function test_can_access_site_content_panel_author() {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'author' ] ) );
		new SiteNavigation();

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );

		$this->assertTrue( $env['@elementor/editor-site-navigation']['can_access_site_content_panel'] );
	}

	public function test_can_access_site_content_panel_subscriber() {
		$this->act_as_subscriber();
		new SiteNavigation();

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );

		$this->assertFalse( $env['@elementor/editor-site-navigation']['can_access_site_content_panel'] );
	}

	public function test_can_access_site_content_panel_pages_only_role() {
		$user_id = self::factory()->user->create();
		$user = new \WP_User( $user_id );
		$user->set_role( 'subscriber' );
		$user->add_cap( 'edit_pages' );
		wp_set_current_user( $user_id );
		new SiteNavigation();

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );

		$this->assertTrue( $env['@elementor/editor-site-navigation']['can_access_site_content_panel'] );
		$this->assertFalse( $user->has_cap( 'edit_posts' ) );
	}

	public function test_can_access_site_content_panel_contributor() {
		wp_set_current_user( self::factory()->user->create( [ 'role' => 'contributor' ] ) );
		new SiteNavigation();

		$env = apply_filters( 'elementor/editor/v2/scripts/env', [] );

		$this->assertTrue( $env['@elementor/editor-site-navigation']['can_access_site_content_panel'] );
	}
}
