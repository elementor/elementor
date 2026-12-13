<?php

namespace Elementor\Modules\CompositeWidgets\Mcp\Preview;

use Elementor\Modules\Mcp\Abilities\Abstract_Ability;
use Elementor\Modules\Mcp\Abilities\Ability_Definition;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * The MCP App (SEP-1865) view that shows a composite widget preview in the chat. It's a static HTML
 * document: the host hands it the preview tool's result, and it fetches the markup from the app-only
 * render tool, so switching a preset re-renders without the model.
 */
class Widget_Preview_App_Resource_Ability extends Abstract_Ability {
	const URI = 'ui://elementor/composite-widget-preview';
	const MIME_TYPE = 'text/html;profile=mcp-app';
	const VIEW_FILE = __DIR__ . '/widget-preview-app.html';
	const FONT_DOMAINS = [ 'https://fonts.googleapis.com', 'https://fonts.gstatic.com' ];

	protected function get_ability_id(): string {
		return 'elementor/composite-widget-preview-app';
	}

	protected function get_definition(): Ability_Definition {
		$description = __( 'Interactive view (MCP App) for elementor/preview-composite-widget. Hosts render it; agents don\'t need to read it.', 'elementor' );

		return new Ability_Definition(
			__( 'Composite Widget Preview App', 'elementor' ),
			$description,
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type' => 'resource',
					'uri' => self::URI,
					'mimeType' => self::MIME_TYPE,
					'description' => $description,
					'_meta' => [ 'ui' => self::get_ui_meta() ],
				],
			],
			fn () => current_user_can( 'edit_posts' )
		);
	}

	public function is_exposed_via_proxy(): bool {
		return false;
	}

	public function execute( $input = [] ) {
		return [
			[
				'uri' => self::URI,
				'mimeType' => self::MIME_TYPE,
				'text' => (string) file_get_contents( self::VIEW_FILE ), // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A local file shipped with the plugin.
				'_meta' => [ 'ui' => self::get_ui_meta() ],
			],
		];
	}

	/**
	 * The site's own origin serves the images and font files the widget's CSS points at.
	 */
	public static function get_ui_meta(): array {
		return [
			'prefersBorder' => true,
			'csp' => [
				'resourceDomains' => array_values( array_unique( array_merge( [ self::get_site_origin() ], self::FONT_DOMAINS ) ) ),
			],
		];
	}

	private static function get_site_origin(): string {
		$parts = wp_parse_url( home_url() );
		$origin = ( $parts['scheme'] ?? 'https' ) . '://' . ( $parts['host'] ?? '' );

		return isset( $parts['port'] ) ? $origin . ':' . $parts['port'] : $origin;
	}
}
