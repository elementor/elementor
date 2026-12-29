<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Render_Hooks;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

/**
 * A native widget with a render hook.
 */
class Render_Hooks_Widget_Fixture implements Has_Render_Hooks {
	const ID = Composite_Widget_Id::TEST_PREFIX . 'render-hooks';
	const RENDER_FILTER = 'elementor/testing/composite-widgets/render-hooks-fixture';

	public static function register_render_hooks(): void {
		add_filter( self::RENDER_FILTER, '__return_true' );
	}

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( 'Render hooks' )
			->template( Element_Builder::make( 'e-flexbox' )->part( 'root' )->build() );
	}
}
