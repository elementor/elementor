<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

/**
 * A native widget with a frontend handler and no settings.
 */
class Handler_Widget_Fixture implements Has_Frontend_Handlers {
	const ID = Composite_Widget_Id::TEST_PREFIX . 'handler';

	public static function register_frontend_handlers(): void {}

	public static function get_script_depends(): array {
		return [];
	}

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( 'Handler' )
			->template(
				Element_Builder::make( 'e-flexbox' )
					->part( 'root' )
					->children( [
						Widget_Builder::make( 'e-heading' )->part( 'label' )->build(),
					] )
					->build()
			);
	}
}
