<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Modules\AtomicWidgets\Controls\Types\Number_Control;
use Elementor\Modules\AtomicWidgets\Controls\Types\Text_Control;
use Elementor\Modules\AtomicWidgets\Elements\Base\Element_Builder;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Builder;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\Number_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A native widget with settings, for tests only: Core ships no native widget with settings yet.
 */
class Settings_Widget_Fixture {
	const ID = 'test/timer';
	const DEFAULT_DURATION = 2;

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
