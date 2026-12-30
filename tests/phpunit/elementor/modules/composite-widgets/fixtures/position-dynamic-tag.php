<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Fixtures;

use Elementor\Core\DynamicTags\Tag;
use Elementor\Modules\DynamicTags\Module as Dynamic_Tags_Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Position_Dynamic_Tag extends Tag {
	const NAME = 'test-position';

	public static string $content = '';
	public static int $render_count = 0;

	public function get_name() {
		return self::NAME;
	}

	public function get_title() {
		return 'Position';
	}

	public function get_group() {
		return Dynamic_Tags_Module::BASE_GROUP;
	}

	public function get_categories() {
		return [ Dynamic_Tags_Module::NUMBER_CATEGORY ];
	}

	public function render() {
		++self::$render_count;

		echo esc_html( self::$content );
	}
}
