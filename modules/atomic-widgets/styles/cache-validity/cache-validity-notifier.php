<?php

namespace Elementor\Modules\AtomicWidgets\Styles\CacheValidity;

use Elementor\Core\Files\Invalidation_Notifier;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Cache_Validity_Notifier {
	const REASONS_BY_ROOT = [
		'local' => 'local_styles',
		'global' => 'global_classes',
		'base' => 'base_styles',
		'default' => 'default_styles',
		'widget' => 'widget_styles',
		'component-styles-related-posts' => 'component_styles',
		'template-styles-related-posts' => 'template_styles',
		'popup-trigger-styles-related-posts' => 'popup_trigger_styles',
	];

	const POST_SCOPED_ROOTS = [
		'local',
		'global',
		'component-styles-related-posts',
		'template-styles-related-posts',
		'popup-trigger-styles-related-posts',
	];

	const MAX_FRONTEND_PATH_LENGTH = 2;

	private static array $notified = [];

	public static function notify( array $keys ): void {
		$root = $keys[0] ?? null;

		if ( ! isset( self::REASONS_BY_ROOT[ $root ] ) || ! Invalidation_Notifier::is_active() ) {
			return;
		}

		$reason = self::REASONS_BY_ROOT[ $root ];

		if ( ! in_array( $root, self::POST_SCOPED_ROOTS, true ) || 1 === count( $keys ) ) {
			self::notify_once( 'all:' . $reason, fn() => Invalidation_Notifier::all( $reason ) );

			return;
		}

		if ( count( $keys ) > self::MAX_FRONTEND_PATH_LENGTH ) {
			return;
		}

		$post_id = (int) $keys[1];

		self::notify_once( $reason . ':' . $post_id, fn() => Invalidation_Notifier::document( $post_id, $reason ) );
	}

	public static function reset(): void {
		self::$notified = [];
	}

	private static function notify_once( string $key, callable $callback ): void {
		if ( isset( self::$notified[ $key ] ) ) {
			return;
		}

		self::$notified[ $key ] = true;

		$callback();
	}
}
