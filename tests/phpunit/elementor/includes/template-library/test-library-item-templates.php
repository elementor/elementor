<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Test_Library_Item_Templates extends Elementor_Test_Base {
	const TEMPLATES_FILE = 'includes/editor-templates/templates.php';

	const UNESCAPED_TITLE_PATTERN = '/\{\{\{\s*(title|altText)\s*\}\}\}/';

	const ESCAPED_TITLE_PATTERN = '/(?<!\{)\{\{\s*title\s*\}\}(?!\})/';

	public function item_templates_provider(): array {
		return [
			'remote item' => [ 'tmpl-elementor-template-library-template-remote' ],
			'local item' => [ 'tmpl-elementor-template-library-template-local' ],
		];
	}

	/**
	 * @dataProvider item_templates_provider
	 */
	public function test_item_attributes_print_the_title_as_text( string $template_id ) {
		// Arrange
		$template = $this->get_script_template( $this->render_templates_file(), $template_id );

		// Act
		$attribute_values = $this->get_attribute_values( $template );

		// Assert
		$this->assertNotEmpty( $attribute_values );
		$this->assertEmpty( preg_grep( self::UNESCAPED_TITLE_PATTERN, $attribute_values ) );
	}

	/**
	 * @dataProvider item_templates_provider
	 */
	public function test_item_labels_include_the_title( string $template_id ) {
		// Arrange
		$template = $this->get_script_template( $this->render_templates_file(), $template_id );

		// Act
		$labels_with_title = preg_grep(
			self::ESCAPED_TITLE_PATTERN,
			$this->get_attribute_values( $template, 'aria-label' )
		);

		// Assert
		$this->assertNotEmpty( $labels_with_title );
	}

	private function render_templates_file(): string {
		$render = function ( string $path ): string {
			ob_start();
			include $path;
			return ob_get_clean();
		};

		return $render->call( Plugin::$instance->common, ELEMENTOR_PATH . self::TEMPLATES_FILE );
	}

	private function get_script_template( string $output, string $template_id ): string {
		$pattern = '/<script type="text\/template" id="' . preg_quote( $template_id, '/' ) . '">(.*?)<\/script>/s';

		$this->assertSame( 1, preg_match( $pattern, $output, $matches ) );

		return $matches[1];
	}

	private function get_attribute_values( string $template, string $attribute_name = '[\w:-]+' ): array {
		preg_match_all( '/\s' . $attribute_name . '="([^"]*)"/', $template, $matches );

		return $matches[1];
	}
}
