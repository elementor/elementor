<?php

namespace Elementor\Tests\Phpunit\Modules\Mcp;

use Elementor\Modules\Mcp\Abilities\Abstract_Ability;
use Elementor\Modules\Mcp\Abilities\Agent_Ready_Scan_App_Resource_Ability;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group Elementor\Modules\Mcp
 */
class Test_Agent_Ready_Scan_App_Resource_Ability extends Elementor_Test_Base {

	private Agent_Ready_Scan_App_Resource_Ability $ability;

	public function setUp(): void {
		parent::setUp();
		$this->ability = new Agent_Ready_Scan_App_Resource_Ability();
	}

	public function test_metadata__exposes_mcp_app_resource() {
		// Assert
		$this->assertSame( 'elementor/agent-ready-scan-app', $this->ability->get_id() );
		$this->assertSame( Abstract_Ability::KIND_RESOURCE, $this->ability->get_kind() );
		$this->assertSame( Agent_Ready_Scan_App_Resource_Ability::URI, $this->ability->get_uri() );
		$this->assertSame( Agent_Ready_Scan_App_Resource_Ability::MIME_TYPE, $this->ability->get_mime_type() );
		$this->assertFalse( $this->ability->is_exposed_via_proxy() );
	}

	public function test_check_permission__denies_non_admin() {
		// Arrange
		$this->act_as_subscriber();

		// Assert
		$this->assertFalse( $this->ability->check_permission() );
	}

	public function test_execute__returns_html_for_admin() {
		// Arrange
		$this->act_as_admin();

		// Act
		$result = $this->ability->execute();

		// Assert
		$this->assertIsString( $result );
		$this->assertStringContainsString( '<!DOCTYPE html>', $result );
		$this->assertStringContainsString( 'ui/notifications/tool-result', $result );
	}
}
