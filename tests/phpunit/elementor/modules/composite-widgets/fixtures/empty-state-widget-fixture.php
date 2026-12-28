<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Escaped_Html_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

class Empty_State_Widget_Fixture {
	const ID = Composite_Widget_Id::TEST_PREFIX . 'captioned';

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( 'Captioned' )
			->template(
				Element_Builder::make( 'e-flexbox' )
					->part( 'root' )
					->children( [
						self::text( 'title', 'Title' ),
						self::text( 'caption', 'Caption' ),
					] )
					->build()
			)
			->general( [] )
			->empty_state( 'caption', 'paragraph' );
	}

	private static function text( string $part, string $text ): array {
		return Widget_Builder::make( 'e-paragraph' )
			->part( $part )
			->settings( [ 'paragraph' => Escaped_Html_Prop_Type::generate( $text ) ] )
			->build();
	}
}
