<?php

namespace Elementor\Modules\AtomicWidgets\CssConverter\Converters;

use Elementor\Modules\AtomicWidgets\CssConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Converter for `text-align`, which accepts the logical `start`/`end` keywords in the style schema.
 * The physical `left`/`right` keywords are mapped to their logical equivalents for the page
 * direction, because CSS resolves them against the element's direction: `left` is `start` in a
 * left-to-right page and `end` in a right-to-left one.
 */
class Text_Align_Property_Converter extends String_Property_Converter {
	private ?bool $is_rtl;

	/**
	 * @param string[]|null $allowed_values The schema enum for `text-align`.
	 * @param bool|null     $is_rtl         Page direction override, for tests. Defaults to is_rtl().
	 */
	public function __construct( ?array $allowed_values, ?bool $is_rtl = null ) {
		parent::__construct( 'text-align', $allowed_values, String_Prop_Type::get_key() );
		$this->is_rtl = $is_rtl;
	}

	protected function do_convert( Conversion_Context $context, array $rule ): bool {
		$value = strtolower( trim( (string) $rule['value'] ) );

		if ( 'left' === $value || 'right' === $value ) {
			$is_rtl = $this->is_rtl ?? ( function_exists( 'is_rtl' ) && is_rtl() );
			$is_start = ( 'left' === $value ) !== $is_rtl;

			$rule['value'] = $is_start ? 'start' : 'end';
		}

		return parent::do_convert( $context, $rule );
	}
}
