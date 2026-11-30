<?php

namespace Elementor\Tests\Phpunit\Elementor\Modules\Agents;

use Elementor\Modules\Agents\Classes\Robots_Txt_Parser;
use PHPUnit\Framework\TestCase;

class Test_Robots_Txt_Parser extends TestCase {

	public function test_parse__collects_rules_from_every_wildcard_group() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nUser-agent: Bingbot\nDisallow: /bing/\n\nUser-agent: *\nDisallow: /private/\n";

		// Act
		$result = $parser->parse( $content );

		// Assert
		$this->assertSame(
			[ 'Disallow: /wp-admin/', 'Allow: /wp-admin/admin-ajax.php', 'Disallow: /private/' ],
			$result['wildcard_rules']
		);
	}

	public function test_parse__treats_consecutive_user_agent_lines_as_one_group() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: Bingbot\nUser-agent: *\nDisallow: /shared/\n";

		// Act
		$result = $parser->parse( $content );

		// Assert
		$this->assertSame( [ 'Disallow: /shared/' ], $result['wildcard_rules'] );
		$this->assertSame( [ 'bingbot' ], $result['user_agents'] );
	}

	public function test_parse__ignores_comments_and_unrelated_fields() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "# note\nUSER-AGENT: *\nDISALLOW: /a/ # trailing\nCrawl-delay: 10\nSitemap: https://example.com/sitemap.xml\nDisallow:\n";

		// Act
		$result = $parser->parse( $content );

		// Assert
		$this->assertSame( [ 'Disallow: /a/' ], $result['wildcard_rules'] );
	}

	public function test_strip_content_signals__removes_signal_from_managed_bot_group_and_keeps_rules() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: *\nDisallow: /a/\n\nuser-agent: gptbot\nDisallow: /private/\nContent-Signal: search=no, ai-input=no, ai-train=no\n";

		// Act
		$result = $parser->strip_content_signals( $content, [ 'GPTBot' ] );

		// Assert
		$this->assertStringNotContainsString( 'Content-Signal', $result );
		$this->assertStringContainsString( "user-agent: gptbot\nDisallow: /private/", $result );
		$this->assertStringContainsString( "User-agent: *\nDisallow: /a/", $result );
	}

	public function test_strip_content_signals__keeps_signal_in_group_shared_with_unmanaged_bot() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: GPTBot\nUser-agent: Bingbot\nContent-Signal: search=no, ai-input=no, ai-train=no\n";

		// Act
		$result = $parser->strip_content_signals( $content, [ 'GPTBot' ] );

		// Assert
		$this->assertSame( $content, $result );
	}

	public function test_strip_content_signals__keeps_signal_in_wildcard_group() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: *\nContent-Signal: search=yes, ai-input=no, ai-train=no\n\nUser-agent: GPTBot\nContent-Signal: search=no, ai-input=no, ai-train=no\n";

		// Act
		$result = $parser->strip_content_signals( $content, [ 'GPTBot' ] );

		// Assert
		$this->assertStringContainsString( 'Content-Signal: search=yes, ai-input=no, ai-train=no', $result );
		$this->assertStringNotContainsString( 'search=no', $result );
	}

	public function test_parse__lowercases_explicit_user_agents() {
		// Arrange
		$parser  = new Robots_Txt_Parser();
		$content = "User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /x/\n";

		// Act
		$result = $parser->parse( $content );

		// Assert
		$this->assertSame( [ 'gptbot' ], $result['user_agents'] );
		$this->assertSame( [ 'Disallow: /x/' ], $result['wildcard_rules'] );
	}
}
