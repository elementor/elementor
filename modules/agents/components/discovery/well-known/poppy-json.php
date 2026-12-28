<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Core\Utils\Hints;
use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Issuer_Guard;
use Elementor\Modules\Agents\Module;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use WpOrg\Requests\IdnaEncoder;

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

	const DEFAULT_HTTPS_PORT = 443;

	const HTTPS_SCHEME = 'https';

	const OPENAPI_API_TYPE = 'openapi';

	const SITE_ICON_SIZE = 512;

	const MAX_ORGANIZATION_NAME_LENGTH = 100;

	const MAX_DOCUMENT_BYTES = 102400;

	const CACHE_TTL_SECONDS = 300;

	const YOAST_TITLES_OPTION = 'wpseo_titles';

	const RANK_MATH_TITLES_OPTION = 'rank-math-options-titles';

	const SURERANK_SETTINGS_OPTION = 'surerank_settings';

	const SURERANK_ONBOARDING_OPTION = 'surerank_settings_onboarding';

	const YOAST_PLUGIN = 'wordpress-seo/wp-seo.php';

	const RANK_MATH_PLUGIN = 'seo-by-rank-math/rank-math.php';

	const SURERANK_PLUGIN = 'surerank/surerank.php';

	/**
	 * WP options that feed organization.name from SEO plugins.
	 * Changes must flush the poppy.json cache.
	 */
	const ORGANIZATION_NAME_OPTIONS = [
		self::YOAST_TITLES_OPTION,
		self::RANK_MATH_TITLES_OPTION,
		self::SURERANK_SETTINGS_OPTION,
		self::SURERANK_ONBOARDING_OPTION,
	];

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
		$domain = $this->get_domain();
		$name   = $this->resolve_organization_name( $domain );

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

	private function resolve_organization_name( string $domain ): string {
		$seo_name = $this->get_seo_organization_name();

		if ( '' !== $seo_name ) {
			return $seo_name;
		}

		$blog_name = $this->normalize_organization_name( get_bloginfo( 'name' ) );

		return '' !== $blog_name ? $blog_name : $domain;
	}

	private function get_seo_organization_name(): string {
		$yoast = $this->get_yoast_organization_name();

		if ( '' !== $yoast ) {
			return $yoast;
		}

		$rank_math = $this->get_rank_math_organization_name();

		if ( '' !== $rank_math ) {
			return $rank_math;
		}

		return $this->get_surerank_organization_name();
	}

	private function get_yoast_organization_name(): string {
		if ( ! $this->is_yoast_active() ) {
			return '';
		}

		$titles = get_option( self::YOAST_TITLES_OPTION, [] );

		if ( ! is_array( $titles ) ) {
			return '';
		}

		if ( 'company' !== ( $titles['company_or_person'] ?? '' ) ) {
			return '';
		}

		return $this->normalize_organization_name( (string) ( $titles['company_name'] ?? '' ) );
	}

	private function get_rank_math_organization_name(): string {
		if ( ! $this->is_rank_math_active() ) {
			return '';
		}

		$titles = get_option( self::RANK_MATH_TITLES_OPTION, [] );

		if ( ! is_array( $titles ) ) {
			return '';
		}

		if ( 'company' !== ( $titles['knowledgegraph_type'] ?? '' ) ) {
			return '';
		}

		return $this->normalize_organization_name( (string) ( $titles['knowledgegraph_name'] ?? '' ) );
	}

	private function get_surerank_organization_name(): string {
		if ( ! $this->is_surerank_active() || ! $this->surerank_represents_organization() ) {
			return '';
		}

		$settings = get_option( self::SURERANK_SETTINGS_OPTION, [] );

		if ( is_array( $settings ) && isset( $settings['schemas'] ) && is_array( $settings['schemas'] ) ) {
			foreach ( $settings['schemas'] as $schema ) {
				if ( ! is_array( $schema ) || 'Organization' !== ( $schema['type'] ?? '' ) ) {
					continue;
				}

				$fields = $schema['fields'] ?? [];

				if ( ! is_array( $fields ) ) {
					continue;
				}

				$name = $this->normalize_organization_name( (string) ( $fields['name'] ?? '' ) );

				if ( '' !== $name ) {
					return $name;
				}
			}
		}

		$onboarding = get_option( self::SURERANK_ONBOARDING_OPTION, [] );

		if ( ! is_array( $onboarding ) ) {
			return '';
		}

		return $this->normalize_organization_name( (string) ( $onboarding['website_name'] ?? '' ) );
	}

	private function is_yoast_active(): bool {
		return defined( 'WPSEO_VERSION' ) || Hints::is_plugin_active( self::YOAST_PLUGIN );
	}

	private function is_rank_math_active(): bool {
		return defined( 'RANK_MATH_VERSION' ) || Hints::is_plugin_active( self::RANK_MATH_PLUGIN );
	}

	private function is_surerank_active(): bool {
		return defined( 'SURERANK_VERSION' ) || Hints::is_plugin_active( self::SURERANK_PLUGIN );
	}

	private function surerank_represents_organization(): bool {
		$onboarding = get_option( self::SURERANK_ONBOARDING_OPTION, [] );

		if ( ! is_array( $onboarding ) || [] === $onboarding ) {
			$settings = get_option( self::SURERANK_SETTINGS_OPTION, [] );

			return is_array( $settings ) && isset( $settings['schemas'] ) && is_array( $settings['schemas'] );
		}

		if ( isset( $onboarding['person_or_organization'] ) ) {
			return 'organization' === $onboarding['person_or_organization'];
		}

		if ( isset( $onboarding['website_type'] ) ) {
			return ! in_array( $onboarding['website_type'], [ 'blog', 'personal' ], true );
		}

		return true;
	}

	private function normalize_organization_name( string $name ): string {
		$decoded = wp_specialchars_decode( $name, ENT_QUOTES );

		if ( $this->is_seo_placeholder_name( $decoded ) ) {
			return '';
		}

		if ( ( new Prompt_Injection_Sanitizer() )->contains_injection( $decoded ) ) {
			return '';
		}

		return mb_substr( trim( $this->sanitize( $decoded ) ), 0, self::MAX_ORGANIZATION_NAME_LENGTH );
	}

	private function is_seo_placeholder_name( string $name ): bool {
		return (bool) preg_match( '/%[a-zA-Z0-9._-]+%/', $name );
	}

	private function build_apis(): array {
		$openapi = $this->module->get_component( 'openapi_spec' );

		if ( ! $openapi instanceof Openapi_Spec || ! $openapi->is_publishable() ) {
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
		$host = $this->encode_host( mb_strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ), 'UTF-8' ) );
		$port = wp_parse_url( home_url(), PHP_URL_PORT );

		if ( $port && self::DEFAULT_HTTPS_PORT !== (int) $port ) {
			return $host . ':' . $port;
		}

		return $host;
	}

	private function encode_host( string $host ): string {
		try {
			return IdnaEncoder::encode( $host );
		} catch ( \Exception $e ) {
			return $host;
		}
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

		return $protected_resource instanceof Abstract_Well_Known_Endpoint && $protected_resource->is_applicable();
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
		$domain = $this->get_domain();
		$name   = '';

		if ( is_array( $organization ) && isset( $organization['name'] ) && is_string( $organization['name'] ) ) {
			$name = $this->normalize_organization_name( $organization['name'] );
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
