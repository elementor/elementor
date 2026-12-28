<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * YouTube videos become e-youtube and self-hosted ones e-self-hosted-video. Vimeo, Dailymotion and VideoPress have
 * no atomic widget, and the image overlay (a picture with a play icon that loads the video on click, or opens it in
 * a lightbox) is behavior with no atomic equivalent, so those videos stay legacy.
 */
class Video_Mapper extends Widget_Mapper_Base {
	const ASPECT_RATIOS = [
		'169' => '16/9',
		'219' => '21/9',
		'43' => '4/3',
		'32' => '3/2',
		'11' => '1/1',
		'916' => '9/16',
	];

	public function get_legacy_type(): string {
		return 'video';
	}

	protected function get_selector_routes(): array {
		return [
			' .elementor-wrapper' => self::base(),
		];
	}

	protected function get_variable_routes(): array {
		return array_merge( parent::get_variable_routes(), [
			// Written from the setting below: the variable holds a decimal (1.77777), the setting the exact ratio.
			'--video-aspect-ratio' => false,
		] );
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$settings = $node['settings'] ?? [];
		$type = (string) ( $settings['video_type'] ?? 'youtube' );

		if ( ! in_array( $type, [ 'youtube', 'hosted' ], true ) ) {
			$context->note( sprintf( 'Atomic has no %s video widget', ucfirst( $type ) ) );

			return null;
		}

		if ( 'yes' === ( $settings['show_image_overlay'] ?? '' ) && ! empty( $settings['image_overlay']['url'] ) ) {
			$context->note( 'The image overlay (click to play, or lightbox) has no atomic equivalent' );

			return null;
		}

		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		$ratio = self::ASPECT_RATIOS[ (string) ( $settings['aspect_ratio'] ?? '169' ) ] ?? '16/9';

		$router->add_default( self::ROOT, 'width', '100%' );
		$router->set( self::ROOT, 'aspect-ratio', $ratio );

		$is_on = fn( string $key, string $fallback = '' ) => 'yes' === (string) ( $settings[ $key ] ?? $fallback );

		if ( 'youtube' === $type ) {
			$props = [
				'source' => (string) ( $settings['youtube_url'] ?? '' ),
				'start' => self::seconds( $settings['start'] ?? null ),
				'end' => self::seconds( $settings['end'] ?? null ),
				'autoplay' => $is_on( 'autoplay' ),
				'mute' => $is_on( 'mute' ),
				'loop' => $is_on( 'loop' ),
				'lazyload' => $is_on( 'lazy_load' ),
				'player_controls' => $is_on( 'controls', 'yes' ),
				'captions' => $is_on( 'cc_load_policy' ),
				'privacy_mode' => $is_on( 'yt_privacy' ),
				// Legacy "Current video channel" (empty) is YouTube's rel=0.
				'rel' => $is_on( 'rel' ),
			];

			return [ $context->make_node( 'e-youtube', array_filter( $props, fn( $value ) => null !== $value ), $router->css( self::ROOT ), [], $node['id'] ?? null ) ];
		}

		$url = $is_on( 'insert_url' )
			? (string) ( $settings['external_url']['url'] ?? '' )
			: (string) ( $settings['hosted_url']['url'] ?? '' );
		$attachment_id = $is_on( 'insert_url' ) ? 0 : (int) ( $settings['hosted_url']['id'] ?? 0 );

		if ( ! $attachment_id && '' === $url ) {
			$context->note( 'The video has no source' );

			return null;
		}

		// The legacy <video> fills its box on black, cropped to the ratio.
		$router->add_default( self::ROOT, 'background-color', '#000000' );
		$router->add_default( self::ROOT, 'object-fit', 'cover' );
		$router->add_default( self::ROOT, 'display', 'block' );
		$router->add_default( self::ROOT, 'max-width', '100%' );

		$poster = $settings['poster'] ?? [];
		$props = [
			// The source takes one of the two: a media-library video goes by its id (the URL is resolved from it).
			'source' => [
				'$$type' => 'video-src',
				'value' => [
					'id' => $attachment_id ? [
						'$$type' => 'video-attachment-id',
						'value' => $attachment_id,
					] : null,
					'url' => $attachment_id ? null : [
						'$$type' => 'url',
						'value' => $url,
					],
				],
			],
			'autoplay' => $is_on( 'autoplay' ),
			'playsinline' => $is_on( 'play_on_mobile' ),
			'mute' => $is_on( 'mute' ),
			'loop' => $is_on( 'loop' ),
			'controls' => $is_on( 'controls', 'yes' ),
			'download' => $is_on( 'download_button' ),
			'preload' => (string) ( $settings['preload'] ?? 'metadata' ),
			'start_time' => self::number( $settings['start'] ?? null ),
			'end_time' => self::number( $settings['end'] ?? null ),
		];

		if ( ! empty( $poster['url'] ) ) {
			$props['poster_enabled'] = true;
			$props['poster'] = [
				'src' => ! empty( $poster['id'] ) ? [ 'id' => (int) $poster['id'] ] : [ 'url' => (string) $poster['url'] ],
				'size' => 'full',
			];
		}

		return [ $context->make_node( 'e-self-hosted-video', array_filter( $props, fn( $value ) => null !== $value ), $router->css( self::ROOT ), [], $node['id'] ?? null ) ];
	}

	private static function seconds( $value ): ?string {
		return is_numeric( $value ) ? (string) (int) $value : null;
	}

	private static function number( $value ): ?int {
		return is_numeric( $value ) ? (int) $value : null;
	}
}
