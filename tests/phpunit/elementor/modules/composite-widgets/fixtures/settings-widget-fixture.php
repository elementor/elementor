<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Widgets\Has_Frontend_Handlers;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

/**
 * A Core widget with settings and a frontend handler, for tests only: Core ships no widget with settings yet.
 */
class Settings_Widget_Fixture implements Has_Frontend_Handlers {
	const ID = Composite_Widget_Id::TEST_PREFIX . 'timer';
	const DEFAULT_DURATION = 2;
	const SCRIPT_HANDLE = 'elementor-test-timer-handler';

	public static function register_frontend_handlers(): void {
		wp_register_script( self::SCRIPT_HANDLE, 'http://example.org/timer-handler.js', [], ELEMENTOR_VERSION, true );
	}

	public static function get_script_depends(): array {
		return [ self::SCRIPT_HANDLE ];
	}

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( 'Timer' )
			->template(
				Element_Builder::make( 'e-flexbox' )
					->part( 'root' )
					->children( [
						Widget_Builder::make( 'e-heading' )->part( 'label' )->build(),
					] )
					->build()
			)
			->general( [
				[
					'section' => 'Content',
					'fields' => [
						[
							'label' => 'Label',
							'target' => [
								'part' => 'label',
								'prop' => 'title',
							],
						],
						[
							'label' => 'Duration',
							'target' => [ 'setting' => 'duration' ],
						],
						[
							'label' => 'Message',
							'target' => [ 'setting' => 'message' ],
						],
					],
				],
			] )
			->setting( 'duration', Number_Prop_Type::make()->default( self::DEFAULT_DURATION ), Number_Control::bind_to( 'duration' )->set_label( 'Duration' ) )
			->setting( 'message', String_Prop_Type::make(), Text_Control::bind_to( 'message' )->set_label( 'Message' ) );
	}
}
