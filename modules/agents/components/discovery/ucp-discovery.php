<?php

namespace Elementor\Modules\Agents\Components\Discovery;

use Elementor\Modules\Agents\Classes\Feature_Component;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Ard_Catalog;
use Elementor\Modules\Agents\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Detects a Universal Commerce Protocol (UCP) profile at /.well-known/ucp and
 * advertises it in the ARD catalog when present.
 *
 * Prefers a readable static file under the site root (zero HTTP). Falls back to
 * a cached loopback GET of home_url()/.well-known/ucp — no origin-root probe
 * for subdirectory installs.
 */
class Ucp_Discovery extends Feature_Component {

	const TRANSIENT_KEY = 'elementor_agents_ucp_profile_exists';

	const TRANSIENT_POSITIVE_TTL = 3600;

	const TRANSIENT_NEGATIVE_TTL = 5 * MINUTE_IN_SECONDS;

	const PROFILE_PATH = '.well-known/ucp';

	const ARD_ENTRY_TYPE = 'application/json';

	const ARD_DISPLAY_NAME = 'UCP profile';

	const ARD_DESCRIPTION = 'Universal Commerce Protocol (UCP) business discovery profile describing this store\'s agentic commerce services and capabilities.';

	const USER_AGENT = 'Elementor-Agent-Ready/UCP-Probe';

	const HTTP_TIMEOUT_SECONDS = 5;

	const HTTP_REDIRECTION_LIMIT = 3;

	public function get_id(): string {
		return 'ucp_discovery';
	}

	public function get_layer(): string {
		return 'discovery';
	}

	public function register(): void {
		add_filter( 'elementor/agents/ard_catalog/entries', [ $this, 'add_ard_catalog_entry' ], 10, 2 );
		add_action( 'elementor/agents/llms_txt/cache_invalidated', [ $this, 'flush_cache' ] );
		add_action( 'activated_plugin', [ $this, 'flush_discovery_caches' ] );
		add_action( 'deactivated_plugin', [ $this, 'flush_discovery_caches' ] );
		add_action( 'add_option_woocommerce_feature_ucp_enabled', [ $this, 'flush_discovery_caches' ] );
		add_action( 'update_option_woocommerce_feature_ucp_enabled', [ $this, 'flush_discovery_caches' ] );
		add_action( 'update_option_permalink_structure', [ $this, 'flush_discovery_caches' ] );
		add_action( 'update_option_home', [ $this, 'flush_discovery_caches' ] );
		add_action( 'update_option_siteurl', [ $this, 'flush_discovery_caches' ] );
	}

	/**
	 * @param mixed  $entries ARD catalog entries.
	 * @param string $home    Site home URL with trailing slash.
	 * @return array
	 */
	public function add_ard_catalog_entry( $entries, $home = '' ): array {
		$entries = (array) $entries;

		if ( ! $this->ucp_profile_exists() ) {
			return $entries;
		}

		$home = is_string( $home ) && '' !== $home
			? trailingslashit( $home )
			: trailingslashit( home_url() );

		$entries[] = [
			'identifier'  => Ard_Catalog::build_identifier( 'profile', 'ucp' ),
			'displayName' => self::ARD_DISPLAY_NAME,
			'type'        => self::ARD_ENTRY_TYPE,
			'url'         => $home . self::PROFILE_PATH,
			'description' => self::ARD_DESCRIPTION,
		];

		return $entries;
	}

	/**
	 * Clears the UCP probe transient only.
	 *
	 * Hooked to elementor/agents/llms_txt/cache_invalidated, which already
	 * flushes ARD catalog caches via Well_Known_Router — do not re-enter that
	 * action from here.
	 */
	public function flush_cache(): void {
		delete_transient( self::TRANSIENT_KEY );
	}

	/**
	 * Clears the UCP probe transient and the ARD catalog response cache.
	 *
	 * Used for UCP/environment hooks that do not go through
	 * elementor/agents/llms_txt/cache_invalidated. Deletes the ARD transient
	 * directly so the global invalidation action is not re-fired.
	 */
	public function flush_discovery_caches(): void {
		$this->flush_cache();
		( new Ard_Catalog() )->flush_cache();
	}

	private function ucp_profile_exists(): bool {
		if ( $this->has_valid_static_ucp_file() ) {
			return true;
		}

		$cached = get_transient( self::TRANSIENT_KEY );

		if ( false !== $cached ) {
			return (bool) $cached;
		}

		$exists = $this->probe_ucp_profile_via_http();
		$ttl    = $exists ? self::TRANSIENT_POSITIVE_TTL : self::TRANSIENT_NEGATIVE_TTL;

		set_transient( self::TRANSIENT_KEY, $exists ? 1 : 0, $ttl );

		return $exists;
	}

	private function has_valid_static_ucp_file(): bool {
		$path = Module::get_llms_file_root_path() . self::PROFILE_PATH;

		if ( ! is_readable( $path ) ) {
			return false;
		}

		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$raw = file_get_contents( $path );

		if ( false === $raw ) {
			return false;
		}

		$data = json_decode( $raw, true );

		return is_array( $data ) && is_array( $data['ucp'] ?? null );
	}

	private function probe_ucp_profile_via_http(): bool {
		$url = trailingslashit( home_url() ) . self::PROFILE_PATH;

		$response = wp_remote_get(
			$url,
			[
				'timeout'     => self::HTTP_TIMEOUT_SECONDS,
				'redirection' => self::HTTP_REDIRECTION_LIMIT,
				'sslverify'   => false,
				'user-agent'  => self::USER_AGENT,
			]
		);

		if ( is_wp_error( $response ) ) {
			return false;
		}

		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return false;
		}

		$decoded = json_decode( wp_remote_retrieve_body( $response ), true );

		return is_array( $decoded ) && is_array( $decoded['ucp'] ?? null );
	}
}
