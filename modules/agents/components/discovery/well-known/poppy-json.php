<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Components\Discovery\Organization_Identity;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Issuer_Guard;
use Elementor\Modules\Agents\Module;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Poppy discovery document — /.well-known/poppy.json (Personal Agent Protocol 1.0, minimal discovery file, see poppy.ax/setup)
 *
 * Opt-in: nothing is served until the owner turns the Poppy setting on.
 *
 * @see https://personalagentprotocol.org/docs/1.0/spec
 */
class Poppy_Json extends Abstract_Well_Known_Endpoint {

	const SLUG = 'poppy.json';

	const PROTOCOL_VERSION = '1.0';

	const REASON_OWN_FILE = 'own_file';

	const REASON_SUBDIRECTORY_INSTALL = 'subdirectory_install';

	const REASON_NOT_HTTPS = 'not_https';

	const REASON_OAUTH_CONFLICT = 'oauth_conflict';

	const REASON_MCP_CONFLICT = 'mcp_conflict';

	const REASON_OAUTH_METADATA_ERROR = 'oauth_metadata_error';

	const HTTPS_SCHEME = 'https';

	const OPENAPI_API_TYPE = 'openapi';

	const SITE_ICON_SIZE = 512;

	const MAX_DOCUMENT_BYTES = 102400;

	const CACHE_TTL_SECONDS = 300;

	private Agent_Ready_Settings $settings;

	private Module $module;

	private Poppy_Issuer_Guard $issuer_guard;

	public function __construct( Agent_Ready_Settings $settings, Module $module, ?Poppy_Issuer_Guard $issuer_guard = null ) {
		$this->settings     = $settings;
		$this->module       = $module;
		$this->issuer_guard = $issuer_guard ?? new Poppy_Issuer_Guard();
	}

	public function get_id(): string {
		return 'poppy_json';
	}

	public function get_well_known_slug(): string {
		return self::SLUG;
	}

	protected function get_cache_ttl(): int {
		return self::CACHE_TTL_SECONDS;
	}

	public function flush_issuer_guard_cache(): void {
		$this->issuer_guard->flush_cache();
	}

	public function is_enabled(): bool {
		return $this->settings->is_poppy_enabled();
	}

	public function is_applicable(): bool {
		$applicable = null === $this->get_blocking_reason();

		/**
		 * Filter whether poppy.json is applicable for this site.
		 *
		 * @param bool $applicable Whether poppy.json can be published.
		 */
		return (bool) apply_filters( 'elementor/agents/poppy/is_applicable', $applicable );
	}

	public function get_blocking_reason(): ?string {
		if ( $this->has_physical_file() ) {
			return self::REASON_OWN_FILE;
		}

		if ( $this->is_subdirectory_install() ) {
			return self::REASON_SUBDIRECTORY_INSTALL;
		}

		if ( ! $this->settings->is_poppy_enabled() ) {
			return null;
		}

		if ( self::HTTPS_SCHEME !== wp_parse_url( home_url(), PHP_URL_SCHEME ) ) {
			return self::REASON_NOT_HTTPS;
		}

		if ( $this->has_published_protected_resource() ) {
			return self::REASON_MCP_CONFLICT;
		}

		$guard_result = $this->issuer_guard->evaluate( $this->get_domain() );

		if ( Poppy_Issuer_Guard::RESULT_CONFLICT === $guard_result ) {
			return self::REASON_OAUTH_CONFLICT;
		}

		if ( Poppy_Issuer_Guard::RESULT_UNEXPECTED_RESPONSE === $guard_result ) {
			return self::REASON_OAUTH_METADATA_ERROR;
		}

		return null;
	}

	public function generate_content(): array {
		$document = [
			'protocol_version' => self::PROTOCOL_VERSION,
			'organization'     => $this->build_organization(),
			'web'              => new \stdClass(),
		];

		/**
		 * Filter the organization object in poppy.json.
		 *
		 * @param array $organization Organization fields.
		 */
		$document['organization'] = (array) apply_filters( 'elementor/agents/poppy/organization', $document['organization'] );

		/**
		 * Filter the web object in poppy.json.
		 *
		 * @param object $web Web discovery object.
		 */
		$web = apply_filters( 'elementor/agents/poppy/web', $document['web'] );
		$document['web'] = ( is_array( $web ) && [] === $web ) ? new \stdClass() : $web;

		$apis = $this->build_apis();

		/**
		 * Filter the apis array in poppy.json. Empty arrays are omitted.
		 *
		 * @param array $apis API descriptors.
		 */
		$apis = (array) apply_filters( 'elementor/agents/poppy/apis', $apis );

		if ( ! empty( $apis ) ) {
			$document['apis'] = $apis;
		}

		/**
		 * Filter the agent object in poppy.json. Empty values are omitted.
		 *
		 * @param array|null $agent Agent descriptor.
		 */
		$agent = apply_filters( 'elementor/agents/poppy/agent', null );

		if ( ! empty( $agent ) ) {
			$document['agent'] = $agent;
		}

		$auth = $this->build_auth();

		/**
		 * Filter the auth object in poppy.json. Empty values are omitted.
		 *
		 * @param array|null $auth Auth descriptor.
		 */
		$auth = apply_filters( 'elementor/agents/poppy/auth', $auth );

		if ( ! empty( $auth ) ) {
			$document['auth'] = $auth;
		}

		/**
		 * Filter the tasks object in poppy.json. Empty values are omitted.
		 *
		 * @param array|null $tasks Tasks descriptor.
		 */
		$tasks = apply_filters( 'elementor/agents/poppy/tasks', null );

		if ( ! empty( $tasks ) ) {
			$document['tasks'] = $tasks;
		}

		/**
		 * Filter the extensions object in poppy.json. Empty values are omitted.
		 *
		 * @param array|null $extensions Extensions descriptor.
		 */
		$extensions = apply_filters( 'elementor/agents/poppy/extensions', null );

		if ( ! empty( $extensions ) ) {
			$document['extensions'] = $extensions;
		}

		/**
		 * Filter the full poppy.json document before size enforcement.
		 *
		 * @param array $document The discovery document.
		 */
		$document = (array) apply_filters( 'elementor/agents/poppy/document', $document );

		return $this->enforce_size_limit( $document );
	}

	private function build_organization(): array {
		$identity = new Organization_Identity();
		$domain   = $identity->get_domain();
		$name     = $identity->resolve_name( $domain );

		$organization = [
			'name'   => $name,
			'domain' => $domain,
		];

		$logo_uri = $this->get_logo_uri();

		if ( '' !== $logo_uri ) {
			$organization['logo_uri'] = $logo_uri;
		}

		return $organization;
	}

	private function build_apis(): array {
		$openapi = $this->module->get_component( 'openapi_spec' );

		if ( ! $this->is_agent_discovery_active() || ! $openapi instanceof Openapi_Spec || ! $openapi->is_publishable() ) {
			return [];
		}

		$description = $openapi->get_poppy_description();

		if ( '' === $description ) {
			return [];
		}

		return [
			[
				'type'        => self::OPENAPI_API_TYPE,
				'url'         => trailingslashit( home_url() ) . Openapi_Spec::ENDPOINT_SLUG,
				'description' => $description,
			],
		];
	}

	/**
	 * @return array{disabled: true}|null
	 */
	private function build_auth(): ?array {
		if ( ! $this->settings->is_poppy_enabled() ) {
			return null;
		}

		if ( Poppy_Issuer_Guard::RESULT_AUTH_DISABLED !== $this->issuer_guard->evaluate( $this->get_domain() ) ) {
			return null;
		}

		return [ 'disabled' => true ];
	}

	private function get_domain(): string {
		return ( new Organization_Identity() )->get_domain();
	}

	private function get_logo_uri(): string {
		$logo_uri = get_site_icon_url( self::SITE_ICON_SIZE );

		if ( '' === $logo_uri ) {
			$logo_uri = (string) wp_get_attachment_image_url( (int) get_theme_mod( 'custom_logo' ), 'full' );
		}

		return 0 === strpos( $logo_uri, self::HTTPS_SCHEME . '://' ) ? $logo_uri : '';
	}

	private function has_physical_file(): bool {
		$path = Module::get_llms_file_root_path() . ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' ) . self::SLUG;

		return file_exists( $path );
	}

	private function is_subdirectory_install(): bool {
		$path = (string) wp_parse_url( home_url(), PHP_URL_PATH );

		return '' !== trim( $path, '/' );
	}

	private function has_published_protected_resource(): bool {
		$protected_resource = $this->module->get_component( 'oauth_protected_resource' );

		return $this->is_agent_discovery_active()
			&& $protected_resource instanceof Abstract_Well_Known_Endpoint
			&& $protected_resource->is_applicable();
	}

	private function is_agent_discovery_active(): bool {
		return $this->settings->is_module_active( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY );
	}

	private function enforce_size_limit( array $document ): array {
		if ( ! $this->exceeds_size_limit( $document ) ) {
			return $document;
		}

		foreach ( [ 'extensions', 'tasks', 'agent', 'apis', 'auth' ] as $optional_key ) {
			if ( ! isset( $document[ $optional_key ] ) ) {
				continue;
			}

			if ( 'auth' === $optional_key && ! empty( $document['auth']['disabled'] ) ) {
				continue;
			}

			unset( $document[ $optional_key ] );

			if ( ! $this->exceeds_size_limit( $document ) ) {
				return $document;
			}
		}

		if ( isset( $document['organization']['logo_uri'] ) ) {
			unset( $document['organization']['logo_uri'] );

			if ( ! $this->exceeds_size_limit( $document ) ) {
				return $document;
			}
		}

		$document['web'] = $this->minimal_web();

		if ( ! $this->exceeds_size_limit( $document ) ) {
			return $document;
		}

		$document['organization'] = $this->minimal_organization( $document['organization'] ?? null );

		if ( ! $this->exceeds_size_limit( $document ) ) {
			return $document;
		}

		return $this->core_document_only( $document );
	}

	/**
	 * @param mixed $organization
	 * @return array{name: string, domain: string}
	 */
	private function minimal_organization( $organization ): array {
		$identity = new Organization_Identity();
		$domain   = $identity->get_domain();
		$name     = '';

		if ( is_array( $organization ) && isset( $organization['name'] ) && is_string( $organization['name'] ) ) {
			$name = $identity->normalize_name( $organization['name'] );
		}

		return [
			'name'   => '' !== $name ? $name : $domain,
			'domain' => $domain,
		];
	}

	private function minimal_web(): \stdClass {
		return new \stdClass();
	}

	/**
	 * Strip unknown top-level keys and keep only the Level 1 core document shape.
	 *
	 * @param array $document Filtered document that still exceeds the size limit.
	 * @return array{protocol_version: string, organization: array{name: string, domain: string}, web: \stdClass, auth?: array{disabled: true}}
	 */
	private function core_document_only( array $document ): array {
		$core = [
			'protocol_version' => self::PROTOCOL_VERSION,
			'organization'     => $this->minimal_organization( $document['organization'] ?? null ),
			'web'              => $this->minimal_web(),
		];

		if ( isset( $document['auth'] ) && is_array( $document['auth'] ) && ! empty( $document['auth']['disabled'] ) ) {
			$core['auth'] = [ 'disabled' => true ];
		}

		return $core;
	}

	private function exceeds_size_limit( array $document ): bool {
		$encoded = wp_json_encode( $document, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );

		return false === $encoded || strlen( $encoded ) >= self::MAX_DOCUMENT_BYTES;
	}
}
