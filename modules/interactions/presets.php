<?php

namespace Elementor\Modules\Interactions;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Presets {
	const DEFAULT_DURATION = 600;
	const DEFAULT_DELAY = 0;
	const DEFAULT_SLIDE_DISTANCE = 100;
	const DEFAULT_SCALE_START = 0;
	const DEFAULT_RELATIVE_TO = 'viewport';
	const DEFAULT_END = 15;
	const DEFAULT_START = 85;

	const BASE_TRIGGERS = [ 'load', 'scrollIn' ];
	const ADDITIONAL_TRIGGERS = [ 'scrollOut', 'scrollOn', 'hover', 'click' ];
	const EVENT_TRIGGER = 'event';
	const CODE_EFFECT_ONLY_TRIGGERS = [ 'doubleClick', 'longPress', 'drag', 'resize', self::EVENT_TRIGGER ];

	const EVENT_NAME_MAX_LENGTH = 40;
	const EVENT_NAME_PATTERN = '/^(?=.{1,' . self::EVENT_NAME_MAX_LENGTH . '}\z)[a-z][a-z0-9]*(?:-[a-z0-9]+)*\z/';

	const DEFAULT_EASING = 'easeIn';
	const BASE_EFFECTS = [ 'fade', 'slide', 'scale' ];
	const CODE_EFFECT = 'code';
	const DEFAULT_CODE_EFFECT_TRIGGER = 'load';
	const ADDITIONAL_EFFECTS = [ 'custom', self::CODE_EFFECT ];

	const TYPES = [ 'in', 'out' ];
	const DEFAULT_TYPE = 'in';
	const DIRECTIONS = [ 'left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right', '' ];

	const BASE_EASING = [ 'easeIn' ];
	const ADDITIONAL_EASING = [ 'easeOut', 'easeInOut', 'backIn', 'backInOut', 'backOut', 'linear' ];

	const DEFAULT_REPEAT = '';
	const REPEAT_OPTIONS = [ 'loop', 'times', '' ];

	public static function easing_options() {
		return array_merge( self::BASE_EASING, self::ADDITIONAL_EASING );
	}

	public static function effects_options() {
		return array_merge( self::BASE_EFFECTS, self::ADDITIONAL_EFFECTS );
	}

	public static function triggers_options() {
		return array_merge( self::BASE_TRIGGERS, self::ADDITIONAL_TRIGGERS );
	}

	public static function storable_triggers_options() {
		return array_merge( self::triggers_options(), self::CODE_EFFECT_ONLY_TRIGGERS );
	}

	public function defaults() {
		return [
			'defaultDuration' => self::DEFAULT_DURATION,
			'defaultDelay' => self::DEFAULT_DELAY,
			'slideDistance' => self::DEFAULT_SLIDE_DISTANCE,
			'scaleStart' => self::DEFAULT_SCALE_START,
			'defaultEasing' => self::DEFAULT_EASING,
			'relativeTo' => self::DEFAULT_RELATIVE_TO,
			'repeat' => self::DEFAULT_REPEAT,
			'start' => self::DEFAULT_START,
			'end' => self::DEFAULT_END,
			'codeEffectOnlyTriggers' => self::CODE_EFFECT_ONLY_TRIGGERS,
		];
	}
}
