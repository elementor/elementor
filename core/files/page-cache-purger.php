<?php
namespace Elementor\Core\Files;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Page_Cache_Purger {
	const ACTION = 'elementor/core/files/purge_page_cache';
	const THROTTLE_TRANSIENT = 'elementor_page_cache_purge_throttle';
	const THROTTLE_SECONDS = 60;

	public function register() {
		add_action( 'elementor/core/files/clear_cache', [ $this, 'purge' ] );
		add_action( self::ACTION, [ $this, 'purge_known_plugins' ] );
	}

	public function purge() {
		add_action( 'shutdown', [ $this, 'fire_purge_action' ] );
	}

	public function fire_purge_action() {
		/**
		 * Filter whether Elementor should purge third-party page caches after clearing files cache.
		 *
		 * @since 4.5.0
		 *
		 * @param bool $should_purge Whether to purge page caches. Default true.
		 */
		if ( ! apply_filters( 'elementor/core/files/should_purge_page_cache', true ) ) {
			return;
		}

		if ( get_transient( self::THROTTLE_TRANSIENT ) ) {
			return;
		}

		set_transient( self::THROTTLE_TRANSIENT, 1, self::THROTTLE_SECONDS );

		/**
		 * Purge third-party page caches.
		 *
		 * Fires once per request on shutdown after Elementor files cache is invalidated,
		 * allowing page-cache plugins and hosting providers to purge cached HTML that may
		 * reference previous CSS versions.
		 *
		 * @since 4.5.0
		 */
		do_action( self::ACTION );
	}

	public function purge_known_plugins() {
		$purgers = [
			'rocket_clean_domain',
			'w3tc_flush_all',
			'wp_cache_clear_cache',
			'wpo_cache_flush',
			'sg_cachepress_purge_cache',
		];

		foreach ( $purgers as $purger ) {
			if ( ! function_exists( $purger ) ) {
				continue;
			}

			try {
				$purger();
			} catch ( \Throwable $e ) {
				continue;
			}
		}

		try {
			do_action( 'litespeed_purge_all' );
		} catch ( \Throwable $e ) {
			return;
		}
	}
}
