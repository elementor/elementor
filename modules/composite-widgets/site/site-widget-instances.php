<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy of a site widget is recognised by its root marker: only site widgets use the `site` id namespace.
 */
class Site_Widget_Instances {
	public static function is_site_widget_root( array $element_data ): bool {
		return null !== self::get_site_widget_id( $element_data );
	}

	public static function get_site_widget_id( array $element_data ): ?string {
		$marker = Widget_Markers::sanitize_widget( $element_data[ Widget_Markers::WIDGET_KEY ] ?? null );

		return ! empty( $marker ) && Widget_Definition::is_site_namespace( $marker['id'] ) ? $marker['id'] : null;
	}

	/**
	 * Site widgets belong to a provider (Elementor Pro). Without one, nothing registers their definition, and
	 * copies are unavailable: not rendered and not returned with their content.
	 *
	 * @param array                $element_data
	 * @param array<string, mixed> $definitions_by_id
	 */
	public static function is_unavailable( array $element_data, array $definitions_by_id ): bool {
		$widget_id = self::get_site_widget_id( $element_data );

		return null !== $widget_id && ! isset( $definitions_by_id[ $widget_id ] );
	}
}
