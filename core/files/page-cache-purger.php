<?php
namespace Elementor\Core\Files;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Page_Cache_Purger {
	const ACTION = 'elementor/core/files/purge_page_cache';

	public function register() {
		add_action( 'elementor/core/files/clear_cache', [ $this, 'purge' ] );
		add_action( self::ACTION, [ $this, 'purge_known_plugins' ] );
	}

	public function purge() {
		if ( has_action( 'shutdown', [ $this, 'fire_purge_action' ] ) ) {
			return;
		}

		add_action( 'shutdown', [ $this, 'fire_purge_action' ] );
	}

	public function fire_purge_action() {
		/**
		 * Fires once per request after Elementor files were invalidated, so page caches
		 * holding HTML that references the previous CSS versions can be purged.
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
			if ( function_exists( $purger ) ) {
				$purger();
			}
		}

		do_action( 'litespeed_purge_all' );
	}
}
