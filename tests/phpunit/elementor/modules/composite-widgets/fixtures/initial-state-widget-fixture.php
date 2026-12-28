<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Styles\Style_States;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/composite-widget-id.php';

class Initial_State_Widget_Fixture {
	const ID = Composite_Widget_Id::TEST_PREFIX . 'cards';
	const DEFAULT_POSITION = 2;

	public static function definition(): Widget_Definition {
		return Widget_Definition::make( self::ID )
			->title( 'Cards' )
			->template(
				Element_Builder::make( 'e-flexbox' )
					->part( 'root' )
					->children( [
						Element_Builder::make( 'e-flexbox' )
							->part( 'cards' )
							->children( [ self::card(), self::card(), self::card() ] )
							->build(),
					] )
					->build()
			)
			->general( [
				[
					'repeater' => 'cards',
					'label' => 'Cards',
					'container' => 'cards',
					'item' => 'card',
					'item_fields' => [],
				],
				[
					'section' => 'Settings',
					'fields' => [
						[
							'label' => 'Initial card',
							'target' => [ 'setting' => 'initial_card' ],
						],
						[
							'label' => 'Name',
							'target' => [ 'setting' => 'name' ],
						],
					],
				],
			] )
			->setting( 'initial_card', Number_Prop_Type::make()->default( self::DEFAULT_POSITION ), Number_Control::bind_to( 'initial_card' ) )
			->setting( 'name', String_Prop_Type::make(), Text_Control::bind_to( 'name' ) )
			->initial_state( 'card', Style_States::SELECTED, 'initial_card' );
	}

	private static function card(): array {
		return Element_Builder::make( 'e-flexbox' )->part( 'card' )->build();
	}
}
