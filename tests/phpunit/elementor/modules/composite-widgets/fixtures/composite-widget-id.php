<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Composite_Widget_Id {
	const VENDOR = 'elementor';
	const GROUP_CORE = 'core';
	const GROUP_SITE = 'site';

	// PHP constant expressions can't call build(), so class constants concatenate these.
	const CORE_PREFIX = self::VENDOR . '/' . self::GROUP_CORE . '/';
	const SITE_PREFIX = self::VENDOR . '/' . self::GROUP_SITE . '/';
	const ACME_PREFIX = 'acme/widgets/';
	const TEST_PREFIX = 'test/widgets/';

	const CORE_KEY_PREFIX = self::VENDOR . '_' . self::GROUP_CORE . '_';
	const CORE_CLASS_PREFIX = 'e-w-' . self::CORE_KEY_PREFIX;
	const TEST_CLASS_PREFIX = 'e-w-test_widgets_';

	public static function build( string $name, string $group = self::GROUP_CORE, string $vendor = self::VENDOR ): string {
		return "{$vendor}/{$group}/{$name}";
	}
}
