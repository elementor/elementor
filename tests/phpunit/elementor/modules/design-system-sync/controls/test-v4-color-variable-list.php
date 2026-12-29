<?php

namespace Elementor\Testing\Modules\DesignSystemSync\Controls;

use Elementor\Modules\DesignSystemSync\Controls\V4_Color_Variable_List;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @group design-system-sync
 */
class Test_V4_Color_Variable_List extends Elementor_Test_Base {
	const TITLE_CELL_PATTERN = '/<span class="[^"]*e-v4-color-variable-list__title">(.*?)<\/span>/s';

	const TITLE_AS_TEXT = '{{ title }}';

	public function test_content_template__prints_the_variable_title_as_text() {
		// Arrange
		$control = new V4_Color_Variable_List();

		// Act
		ob_start();
		$control->content_template();
		$template = ob_get_clean();

		// Assert
		$this->assertSame( 1, preg_match( self::TITLE_CELL_PATTERN, $template, $matches ) );
		$this->assertSame( self::TITLE_AS_TEXT, trim( $matches[1] ) );
	}
}
