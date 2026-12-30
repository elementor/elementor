<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Agent_Ready_Settings;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Central router for all /.well-known/ endpoints.
 *
 * Hooks template_redirect at priority 1, consistent with the module's
 * existing llms.txt handler. Endpoints self-register via register_endpoint().
 *
 * The router checks both is_enabled() (user preference seam on Feature_Component)
 * and is_applicable() (hard dependency gate on Abstract_Well_Known_Endpoint)
 * before serving. When neither gate passes, the request falls through to
 * WordPress's normal 404 path — no stub document is ever served for a
 * feature that is not active or not yet applicable.
 *
 * Cache invalidation: listens to elementor/agents/llms_txt/cache_invalidated,
 * which fires on post save, theme switch, plugin activate/deactivate, and
 * Elementor cache clear — covering every scenario that could change a well-known
 * document's content.
 */
class Well_Known_Router {

	const WELL_KNOWN_PREFIX = '/.well-known/';

	/** @var Abstract_Well_Known_Endpoint[] Keyed by well-known slug. */
	private array $endpoints = [];

	/** @var array<string, string> Legacy slug => canonical redirect target slug. */
	private array $legacy_redirects = [];

	private Agent_Ready_Settings $settings;

	public function __construct( Agent_Ready_Settings $settings ) {
		$this->settings = $settings;
	}

	/**
	 * Wire the router into WordPress.
	 * Called once by Module after the router is instantiated.
	 */
	public function init(): void {
		add_action( 'template_redirect', [ $this, 'maybe_handle' ], 1 );
		add_action( 'elementor/agents/llms_txt/cache_invalidated', [ $this, 'flush_all_caches' ] );
	}

	/**
	 * Register an endpoint.
	 *
	 * Called for every well-known component in Module's registration pass.
	 * Endpoints that are disabled or not-applicable are still registered so
	 * get_all_endpoints() is always complete (e.g. for a future settings UI).
	 */
	public function register_endpoint( Abstract_Well_Known_Endpoint $endpoint ): void {
		$this->endpoints[ $endpoint->get_well_known_slug() ] = $endpoint;

		// Also register extensionless aliases (see Abstract_Well_Known_Endpoint::get_slug_aliases()).
		foreach ( $endpoint->get_slug_aliases() as $alias ) {
			$this->endpoints[ $alias ] = $endpoint;
		}

		foreach ( $endpoint->get_legacy_redirect_slugs() as $legacy_slug ) {
			$this->legacy_redirects[ $legacy_slug ] = $endpoint->get_well_known_slug();
		}
	}

	/**
	 * Template_redirect handler.
	 * Intercepts /.well-known/* requests and dispatches to the matching endpoint.
	 */
	public function maybe_handle(): void {
		$path = $this->get_normalized_path();

		if ( '' === $path || 0 !== strpos( $path, self::WELL_KNOWN_PREFIX ) ) {
			return;
		}

		$slug = substr( $path, strlen( self::WELL_KNOWN_PREFIX ) );
		$slug = rtrim( strtok( $slug, '?' ), '/' );

		if ( '' === $slug ) {
			return;
		}

		if ( ! $this->settings->is_agent_discovery_enabled() && Poppy_Json::SLUG !== $slug ) {
			return;
		}

		if ( isset( $this->legacy_redirects[ $slug ] ) ) {
			$target_slug = $this->legacy_redirects[ $slug ];
			$target      = $this->endpoints[ $target_slug ] ?? null;

			if ( $target instanceof Abstract_Well_Known_Endpoint
				&& $target->is_enabled()
				&& $target->is_applicable()
			) {
				$this->redirect_legacy_slug( $slug ); // exits
			}

			return;
		}

		if ( ! isset( $this->endpoints[ $slug ] ) ) {
			return; // Unknown endpoint — let WordPress 404.
		}

		$endpoint = $this->endpoints[ $slug ];

		if ( ! $endpoint->is_enabled() || ! $endpoint->is_applicable() ) {
			return; // Feature off or not applicable — fall through to 404.
		}

		$endpoint->handle_request(); // exits
	}

	/**
	 * Resolve the absolute Location URL for a registered legacy slug, or null.
	 */
	public function get_legacy_redirect_location( string $slug ): ?string {
		if ( ! isset( $this->legacy_redirects[ $slug ] ) ) {
			return null;
		}

		return trailingslashit( home_url() ) . ltrim( self::WELL_KNOWN_PREFIX, '/' ) . $this->legacy_redirects[ $slug ];
	}

	private function redirect_legacy_slug( string $slug ): void {
		$location = $this->get_legacy_redirect_location( $slug );

		if ( null === $location ) {
			return;
		}

		if ( ! wp_safe_redirect( $location, 301 ) ) {
			return;
		}

		exit;
	}

	/**
	 * Flush cached responses for every registered endpoint.
	 * Hooked into elementor/agents/llms_txt/cache_invalidated.
	 */
	public function flush_all_caches(): void {
		foreach ( $this->endpoints as $endpoint ) {
			$endpoint->flush_cache();
		}
	}

	/**
	 * Return all registered endpoints regardless of enabled/applicable state.
	 *
	 * @return Abstract_Well_Known_Endpoint[]
	 */
	public function get_all_endpoints(): array {
		return $this->endpoints;
	}

	/**
	 * Return only the endpoints that are currently active (enabled AND applicable).
	 * Used by Ard_Manifest to enumerate live capabilities.
	 *
	 * @return Abstract_Well_Known_Endpoint[]
	 */
	public function get_active_endpoints(): array {
		return array_filter(
			$this->endpoints,
			static function ( Abstract_Well_Known_Endpoint $e ): bool {
				return $e->is_enabled() && $e->is_applicable();
			}
		);
	}

	/**
	 * Whether a single registered endpoint is enabled and applicable.
	 *
	 * Prefer this over get_active_endpoints() on hot paths (e.g. Link headers)
	 * so unrelated endpoints are not probed just to advertise one Link.
	 */
	public function is_endpoint_active( string $slug ): bool {
		if ( ! isset( $this->endpoints[ $slug ] ) ) {
			return false;
		}

		$endpoint = $this->endpoints[ $slug ];

		return $endpoint->is_enabled() && $endpoint->is_applicable();
	}

	/**
	 * Return each endpoint once (aliases dropped) when it is relevant to this site,
	 * regardless of whether the admin has switched discovery on.
	 *
	 * @return Abstract_Well_Known_Endpoint[] Keyed by canonical slug.
	 */
	public function get_applicable_endpoints(): array {
		$applicable = [];

		foreach ( $this->endpoints as $endpoint ) {
			if ( $endpoint->is_applicable() ) {
				$applicable[ $endpoint->get_well_known_slug() ] = $endpoint;
			}
		}

		return $applicable;
	}

	// ------------------------------------------------------------------
	// Internals
	// ------------------------------------------------------------------

	/**
	 * Extract the request path, stripping the home_url() prefix for
	 * subdirectory WordPress installs — the same logic used by Request_Path::matches().
	 */
	private function get_normalized_path(): string {
		$path = \Elementor\Modules\Agents\Classes\Request_Path::get_relative_path();

		return untrailingslashit( $path );
	}
}
