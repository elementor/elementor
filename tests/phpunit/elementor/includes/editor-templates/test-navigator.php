<?php
namespace Elementor\Tests\Phpunit\Elementor\Includes\Editor_Templates;

use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Navigator extends Elementor_Test_Base {

	public function test_root_empty_template_renders_structure_icon_and_copy() {
		// Act
		$output = $this->render_template();
		$empty_template = $this->extract_template( $output, 'tmpl-elementor-navigator__root--empty' );

		// Assert
		$this->assertStringContainsString( '<svg class="elementor-navigator__empty__icon"', $empty_template );
		$this->assertStringContainsString( 'aria-hidden="true"', $empty_template );
		$this->assertStringContainsString( 'class="elementor-navigator__empty__title">No elements yet<', $empty_template );
		$this->assertStringContainsString(
			'Add elements to your page to view, navigate, and organize them here.',
			$empty_template
		);
	}

	public function test_root_empty_template_has_no_legacy_illustration_or_copy() {
		// Act
		$output = $this->render_template();
		$empty_template = $this->extract_template( $output, 'tmpl-elementor-navigator__root--empty' );

		// Assert
		$this->assertStringNotContainsString( 'information.svg', $empty_template );
		$this->assertStringNotContainsString( 'elementor-nerd-box', $empty_template );
		$this->assertStringNotContainsString( 'Easy Navigation is Here!', $empty_template );
	}

	private function render_template(): string {
		ob_start();
		include ELEMENTOR_PATH . 'includes/editor-templates/navigator.php';
		return ob_get_clean();
	}

	private function extract_template( string $output, string $id ): string {
		$start = strpos( $output, 'id="' . $id . '"' );
		$this->assertNotFalse( $start, "Template {$id} was not rendered." );

		$end = strpos( $output, '</script>', $start );

		return substr( $output, $start, $end - $start );
	}
}
