<?php

namespace Elementor\Modules\AtomicWidgets\PropTypes;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The HTML tag of an atomic heading widget.
 *
 * Uses its own `$$type` so older versions can migrate newer tags (such as `span`)
 * back to `h2` via migrations/operations/string-to-heading-html-tag.json.
 */
class Heading_Html_Tag_Prop_Type extends Html_Tag_Prop_Type {
	public static function get_key(): string {
		return 'heading-html-tag';
	}
}
