<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Classes\Edge_Purge_Urls;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Agent_Skills;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;
use Elementor\Modules\Agents\Content_Generator;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Edge_Purge_Urls extends Elementor_Test_Base {

	public function test_get_urls__includes_agent_skills_index_and_legacy_redirect() {
		// Arrange
		$settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$settings->ensure_option_exists();
		$settings->activate();
		$router = new Well_Known_Router( $settings );
		$router->register_endpoint( new Agent_Skills() );
		$purge = new Edge_Purge_Urls( $router );

		// Act
		$urls = $purge->get_urls();

		// Assert
		$this->assertContains( home_url( '/.well-known/' . Agent_Skills::INDEX_SLUG ), $urls );
		$this->assertContains( home_url( '/.well-known/' . Agent_Skills::LEGACY_SLUG ), $urls );
	}

	public function test_get_urls__includes_extra_post_markdown_url() {
		// Arrange
		$settings = new Agent_Ready_Settings( new Content_Generator( new Prompt_Injection_Sanitizer() ) );
		$settings->ensure_option_exists();
		$settings->activate();
		$router = new Well_Known_Router( $settings );
		$purge  = new Edge_Purge_Urls( $router );
		$extra  = [ home_url( '/about.md' ) ];

		// Act
		$urls = $purge->get_urls( $extra );

		// Assert
		$this->assertContains( home_url( '/about.md' ), $urls );
		$this->assertContains( home_url( '/llms.txt' ), $urls );
		$this->assertContains( home_url( '/index.md' ), $urls );
	}
}
