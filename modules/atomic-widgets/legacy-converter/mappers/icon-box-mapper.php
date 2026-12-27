<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Icon_Box_Mapper extends Media_Box_Mapper_Base {
	const POSITIONS = [
		'block-start' => 'top',
		'top' => 'top',
		'block-end' => 'bottom',
		'bottom' => 'bottom',
		'inline-start' => 'start',
		'left' => 'start',
		'inline-end' => 'end',
		'right' => 'end',
	];

	private string $view = 'default';

	public function get_legacy_type(): string {
		return 'icon-box';
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$this->view = (string) ( $node['settings']['view'] ?? 'default' );

		return parent::map( $node, $children, $context );
	}

	protected function get_selector_routes(): array {
		return array_merge(
			[
				' .elementor-icon-box-wrapper' => self::base( self::WRAP ),
				' .elementor-icon-box-icon' => self::base( self::MEDIA ),
				' .elementor-icon-box-content' => self::base( self::CONTENT ),
				' .elementor-icon-box-title' => self::base( self::TITLE ),
				' .elementor-icon-box-title a' => self::base( self::TITLE ),
				' .elementor-icon-box-title, .elementor-icon-box-title a' => self::base( self::TITLE ),
				' .elementor-icon-box-description' => self::base( self::DESCRIPTION ),
				':has(:hover) .elementor-icon-box-title' => false,
				':has(:focus) .elementor-icon-box-title' => false,
				':has(:hover) .elementor-icon-box-title, .elementor-icon-box-title a' => false,
			],
			Icon_Builder::routes( self::MEDIA, $this->view )
		);
	}

	protected function get_positions( array $settings ): array {
		$positions = [];
		$value = 'block-start';

		foreach ( [
			Legacy_Css_Collector::DESKTOP => 'position',
			'tablet' => 'position_tablet',
			'mobile' => 'position_mobile',
		] as $breakpoint => $key ) {
			if ( ! empty( $settings[ $key ] ) ) {
				$value = (string) $settings[ $key ];
			}

			$positions[ $breakpoint ] = self::POSITIONS[ $value ] ?? 'top';
		}

		return $positions;
	}

	protected function make_media( array $settings, Style_Router $router, Conversion_Context $context ): ?array {
		$svg = Icon_Builder::svg_setting( $settings['selected_icon'] ?? null );

		if ( null === $svg ) {
			$router->remove_target( self::MEDIA );

			if ( ! empty( $settings['icon'] ) ) {
				$context->note( 'The old-style (Font Awesome 4) icon was left out' );
			}

			return null;
		}

		Icon_Builder::finalize( $router, self::MEDIA, $this->view, (string) ( $settings['shape'] ?? 'circle' ), $context );
		$router->add_default( self::MEDIA, 'flex-shrink', '0' );

		return $context->make_node( 'e-svg', [
			'svg' => $svg,
			'link' => self::link( $settings['link'] ?? null ),
		], $router->css( self::MEDIA ) );
	}
}
