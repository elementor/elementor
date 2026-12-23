<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Components\Discovery\Organization_Identity;
use Elementor\Modules\Agents\Components\Discovery\Poppy\Poppy_Issuer_Guard;
use Elementor\Modules\Agents\Components\Discovery\Representative_Queries_Builder;
use Elementor\Modules\Agents\Module;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * ARD catalog — /.well-known/ard.json (Agentic Resource Discovery v1.0)
 *
 * Lists the agent-facing artifacts this site serves as ARD entries, each with
 * a domain-anchored URN identifier and the media type its URL actually returns.
 * Also reachable at the predecessor path /.well-known/ai-catalog.json.
 * The document declares AI Catalog specVersion 1.0, which consumers require.
 *
 * Not applicable when the site owner already publishes a physical catalog, so
 * an existing ard.json or ai-catalog.json is never contradicted.
 *
 * @see https://github.com/ards-project/ard-spec/blob/main/spec/ard.md
 */
class Ard_Catalog extends Abstract_Well_Known_Endpoint {

	const PHYSICAL_CATALOG_FILES = [ 'ard.json', 'ai-catalog.json' ];

	const SPEC_VERSION = '1.0';

	const URN_PREFIX = 'urn:air:';

	/**
	 * ARD identifier pattern — urn:air:<publisher>:<name>[:<kind>]
	 * Anchored with /D to reject trailing newlines.
	 *
	 * @see https://github.com/ards-project/ard-spec/blob/main/spec/schemas/ard-entry.schema.json#L26
	 */
	const IDENTIFIER_PATTERN = '/^urn:air:[a-zA-Z0-9.-]+:(?:[a-zA-Z0-9._~!$&\'()*+,;=@\/-]|%[0-9a-fA-F]{2})+(?::(?:[a-zA-Z0-9._~!$&\'()*+,;=@\/-]|%[0-9a-fA-F]{2})+)?$/D';

	const LLMS_TXT_MEDIA_TYPE = 'text/plain';

	const AGENT_SKILLS_SLUG = Agent_Skills::INDEX_SLUG;

	const AGENT_SKILLS_IDENTIFIER_NAME = 'agent-skills';

	const AGENT_SKILLS_REPRESENTATIVE_QUERIES = [
		'What agent skills does this site publish?',
		'Where is the Agent Skills discovery index for this site?',
		'Which public skills can an agent install from this site?',
	];

	const POPPY_REPRESENTATIVE_QUERIES = [
		'What is this organization\'s Personal Agent Protocol profile?',
		'Where is the poppy.json discovery document for this site?',
		'Which agent-facing APIs does this site advertise via Poppy?',
	];

	/**
	 * Short TTL while the Poppy issuer guard is mid-probe, so a Poppy-less
	 * catalog is not retained for the default 15-minute well-known window.
	 */
	const POPPY_ISSUER_IN_PROGRESS_CACHE_TTL_SECONDS = 15;

	private const POPPY_ISSUER_GUARD_IN_PROGRESS = 'in_progress';

	private ?Module $module;

	public function __construct( ?Module $module = null ) {
		$this->module = $module;
	}

	public function get_id(): string {
		return 'ard_catalog';
	}

	public function get_well_known_slug(): string {
		return 'ard.json';
	}

	public function get_slug_aliases(): array {
		return [ 'ai-catalog.json', 'ard', 'ai-catalog' ];
	}

	public function get_transient_key(): string {
		return parent::get_transient_key() . '_v2';
	}

	protected function get_cache_ttl(): int {
		$endpoint = $this->get_poppy_endpoint();

		if ( ! $endpoint instanceof Poppy_Json || ! $endpoint->is_enabled() ) {
			return parent::get_cache_ttl();
		}

		if ( $this->is_poppy_issuer_guard_in_progress() ) {
			return self::POPPY_ISSUER_IN_PROGRESS_CACHE_TTL_SECONDS;
		}

		return Poppy_Json::CACHE_TTL_SECONDS;
	}

	public function is_applicable(): bool {
		if ( $this->has_physical_catalog_file() ) {
			return false;
		}

		/**
		 * Gates the ARD catalog, e.g. when another plugin publishes its own.
		 *
		 * @param bool $applicable Default true.
		 */
		return (bool) apply_filters( 'elementor/agents/ard_catalog/is_applicable', true );
	}

	protected function generate_content(): array {
		$home     = trailingslashit( home_url() );
		$identity = new Organization_Identity();
		$domain   = $identity->get_domain();
		$did_web  = $identity->get_did_web();

		$host = [
			'displayName' => $identity->resolve_name( $domain ),
		];

		if ( '' !== $did_web ) {
			$host['identifier'] = $did_web;
		}

		$built_in_entries = array_merge(
			$this->build_llms_txt_entries( $home ),
			$this->build_agent_skills_entries( $home ),
			$this->build_openapi_entries( $home ),
			$this->build_poppy_entries( $home )
		);

		/**
		 * Filter the ARD catalog entries before serialisation.
		 * Each entry's type must match the media type its url actually serves.
		 *
		 * @param array[] $entries Built-in catalog entries.
		 * @param string  $home    The site home URL with trailing slash.
		 */
		$entries = (array) apply_filters( 'elementor/agents/ard_catalog/entries', $built_in_entries, $home );

		foreach ( $entries as $entry ) {
			$id = is_array( $entry ) ? ( $entry['identifier'] ?? null ) : null;

			if ( is_string( $id ) && self::is_valid_identifier( $id ) ) {
				continue;
			}

			_doing_it_wrong(
				__METHOD__,
				sprintf(
					'ARD catalog entry has missing or invalid identifier: %s',
					esc_html( is_string( $id ) ? $id : gettype( $id ) )
				),
				'4.5.0'
			);
		}

		return [
			'specVersion' => self::SPEC_VERSION,
			'host'        => $host,
			'entries'     => array_values( $entries ),
		];
	}

	private function has_physical_catalog_file(): bool {
		$well_known_path = Module::get_llms_file_root_path() . ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' );

		foreach ( self::PHYSICAL_CATALOG_FILES as $filename ) {
			if ( file_exists( $well_known_path . $filename ) ) {
				return true;
			}
		}

		return false;
	}

	private function get_module(): ?Module {
		if ( null !== $this->module ) {
			return $this->module;
		}

		$module = Plugin::$instance->modules_manager->get_modules( 'agents' );

		return $module instanceof Module ? $module : null;
	}

	/**
	 * Build an ARD identifier — urn:air:<publisher>:<name>[:<kind>]
	 *
	 * Per ARD v1.0 Appendix C, <kind> is an optional single-component suffix.
	 * Subdirectory site paths are included in <name> using '/' as the separator
	 * per the spec recommendation: "a publisher MAY use `/` or `.` to organize names".
	 *
	 * Examples:
	 * - Root site: urn:air:example.com:llms-txt:document
	 * - Subdirectory: urn:air:example.com:team/docs/llms-txt:document
	 *
	 * Note: the argument order differs from the URN component order. The method signature
	 * keeps $kind first to match callers' existing invocations.
	 *
	 * @see https://github.com/ards-project/ard-spec/blob/main/spec/ard.md#appendix-c-agent-naming-urn-format
	 * @param string $kind The entry kind (e.g. 'document', 'skills', 'api', 'server').
	 * @param string $name The entry name (e.g. 'llms-txt', 'openapi', 'elementor-mcp').
	 * @return string The ARD identifier.
	 */
	public static function build_identifier( string $kind, string $name ): string {
		$publisher   = ( new self() )->build_publisher();
		$name_prefix = self::build_name_prefix();
		$full_name   = $name_prefix . $name;

		return self::URN_PREFIX . $publisher . ':' . $full_name . ':' . $kind;
	}

	/**
	 * Build the publisher component of the ARD identifier.
	 *
	 * Per ARD v1.0, the publisher is the fully qualified domain name from the site URL.
	 * IPv4 addresses are used as-is. IPv6 addresses (bracketed) are converted to dashed
	 * form with brackets stripped (e.g., [2001:db8::1] becomes 2001-db8--1) so colons
	 * don't inject extra URN components. Ports are dropped by wp_parse_url.
	 * The publisher is lowercased per ARD recommendations.
	 *
	 * @see https://github.com/ards-project/ard-spec/blob/main/spec/ard.md#appendix-c-agent-naming-urn-format
	 * @return string The publisher component (domain or IP address).
	 */
	protected function build_publisher(): string {
		$home_url = home_url();
		$host     = wp_parse_url( $home_url, PHP_URL_HOST );

		// Unparsable or empty hosts still need a schema-valid publisher.
		if ( ! $host ) {
			return 'localhost';
		}

		if ( str_starts_with( $host, '[' ) && str_ends_with( $host, ']' ) ) {
			$ipv6 = substr( $host, 1, -1 );
			$host = str_replace( ':', '-', $ipv6 );
		}

		$host = strtolower( $host );

		if ( 1 === preg_match( '/[^\x00-\x7F]/', $host ) ) {
			$ascii = $this->idn_to_ascii( $host );

			if ( false === $ascii || '' === $ascii ) {
				try {
					$ascii = \WpOrg\Requests\IdnaEncoder::encode( $host );
				} catch ( \Exception $e ) {
					$ascii = false;
				}
			}

			if ( is_string( $ascii ) && '' !== $ascii ) {
				$host = $ascii;
			}
		}

		$host = strtolower( $host );

		// ARD entry schema requires publisher ^[a-zA-Z0-9.-]+; replace other chars with '-'.
		// Collision risk: my_site.local and my-site.local both become my-site.local (local/dev hosts).
		return preg_replace( '/[^a-z0-9.-]/', '-', $host );
	}

	/**
	 * Convert an IDN host to ASCII via intl when available.
	 *
	 * @param string $host Lowercased host that may contain non-ASCII characters.
	 * @return string|false ASCII host, or false when intl is unavailable or conversion fails.
	 */
	protected function idn_to_ascii( string $host ) {
		if ( ! function_exists( 'idn_to_ascii' ) ) {
			return false;
		}

		if ( '' === $host ) {
			return false;
		}

		$result = idn_to_ascii( $host, IDNA_DEFAULT, INTL_IDNA_VARIANT_UTS46 );

		if ( false === $result || '' === $result ) {
			return false;
		}

		return $result;
	}

	/**
	 * Build the name prefix for subdirectory sites.
	 *
	 * When the site is in a subdirectory, the path is included in the identifier's
	 * name component using '/' as the separator per ARD v0.91 Appendix C:
	 * "a publisher MAY use `/` or `.` to organize names, as in
	 * urn:air:example.com:finance/trading/trader".
	 *
	 * Forward slashes are explicitly allowed in RFC 8141 NSS characters and do not
	 * need percent-encoding. Only characters outside the allowed set are encoded.
	 *
	 * @see https://github.com/ards-project/ard-spec/blob/main/spec/ard.md#appendix-c-agent-naming-urn-format
	 * @return string The name prefix with trailing slash if non-empty, or empty string.
	 */
	private static function build_name_prefix(): string {
		$home_url = home_url();
		$path     = wp_parse_url( $home_url, PHP_URL_PATH );

		if ( ! $path || '/' === $path ) {
			return '';
		}

		$path = trim( $path, '/' );

		$segments = explode( '/', $path );
		$segments = array_map( [ self::class, 'sanitize_urn_segment' ], $segments );

		return implode( '/', $segments ) . '/';
	}

	/**
	 * Sanitize a URN path segment to conform to RFC 8141 NSS characters.
	 *
	 * Per ARD v0.91 Appendix C and RFC 8141, the name and kind components may use:
	 * [a-zA-Z0-9._~!$&'()*+,;=@/-] or percent-encoded characters.
	 * Colons are explicitly excluded ("neither <name> nor <kind> contains a literal colon").
	 *
	 * Forward slashes '/' are explicitly allowed and used for internal name structure,
	 * so we preserve them. Only characters outside the allowed set are percent-encoded.
	 *
	 * @see https://github.com/ards-project/ard-spec/blob/main/spec/ard.md#appendix-c-agent-naming-urn-format
	 * @see https://github.com/ards-project/ard-spec/blob/main/conformance/bin/conformance-test#L29
	 * @param string $segment The path segment to sanitize.
	 * @return string The sanitized segment.
	 */
	private static function sanitize_urn_segment( string $segment ): string {
		static $allowed_pattern = '/[^a-zA-Z0-9._~!$&\'()*+,;=@\/-]/';

		return preg_replace_callback(
			$allowed_pattern,
			static function ( $matches ) {
				return rawurlencode( $matches[0] );
			},
			$segment
		);
	}

	/**
	 * Check whether an identifier conforms to the ARD urn:air grammar.
	 *
	 * @param string $identifier The identifier to validate.
	 * @return bool True if valid, false otherwise.
	 */
	public static function is_valid_identifier( string $identifier ): bool {
		return 1 === preg_match( self::IDENTIFIER_PATTERN, $identifier );
	}

	private function build_llms_txt_entries( string $home ): array {
		$module = $this->get_module();

		if ( ! $module || ! $module->should_advertise_llms_txt() ) {
			return [];
		}

		$entry = [
			'identifier'  => self::build_identifier( 'document', 'llms-txt' ),
			'displayName' => 'llms.txt',
			'type'        => self::LLMS_TXT_MEDIA_TYPE,
			'url'         => $home . Module::LLMS_FILENAME,
			'description' => 'Plain-text overview of this site and its key pages, written for language models.',
		];

		$queries = $this->build_representative_queries( $entry['identifier'], 'llms.txt' );

		if ( ! empty( $queries ) ) {
			$entry['representativeQueries'] = $queries;
		}

		return [ $entry ];
	}

	private function build_agent_skills_entries( string $home ): array {
		$module = $this->get_module();
		$router = $module ? $module->get_component( 'well_known_router' ) : null;

		if ( ! $router instanceof Well_Known_Router ) {
			return [];
		}

		$active = $router->get_active_endpoints();
		$endpoint = $active[ self::AGENT_SKILLS_SLUG ] ?? null;

		if ( ! $endpoint instanceof Agent_Skills || ! $endpoint->has_skills() ) {
			return [];
		}

		return [
			[
				'identifier'            => self::build_identifier( 'skills', self::AGENT_SKILLS_IDENTIFIER_NAME ),
				'displayName'           => 'Agent skills',
				'type'                  => $endpoint->get_content_type(),
				'url'                   => $home . ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' ) . self::AGENT_SKILLS_SLUG,
				'description'           => 'Agent Skills discovery index (RFC v0.2.0) listing public skills this site publishes.',
				'representativeQueries' => self::AGENT_SKILLS_REPRESENTATIVE_QUERIES,
			],
		];
	}

	private function build_openapi_entries( string $home ): array {
		$module = $this->get_module();

		if ( ! $module ) {
			return [];
		}

		$component = $module->get_component( 'openapi_spec' );

		if ( ! $component instanceof Openapi_Spec || ! $component->is_publishable() ) {
			return [];
		}

		$entry = [
			'identifier'  => self::build_identifier( 'api', 'openapi' ),
			'displayName' => 'OpenAPI',
			'type'        => 'application/json',
			'url'         => $home . 'openapi.json',
			'description' => 'OpenAPI 3.0.3 specification describing the WordPress REST API endpoints safe for agent access.',
		];

		$queries = $this->build_representative_queries( $entry['identifier'], 'openapi' );

		if ( ! empty( $queries ) ) {
			$entry['representativeQueries'] = $queries;
		}

		return [ $entry ];
	}

	private function build_poppy_entries( string $home ): array {
		$endpoint = $this->get_poppy_endpoint();

		if ( ! $endpoint instanceof Poppy_Json || ! $endpoint->is_enabled() || ! $endpoint->is_applicable() ) {
			return [];
		}

		return [
			[
				'identifier'            => self::build_identifier( 'profile', 'poppy' ),
				'displayName'           => 'Poppy (Personal Agent Protocol)',
				'type'                  => $endpoint->get_content_type(),
				'url'                   => $home . ltrim( Well_Known_Router::WELL_KNOWN_PREFIX, '/' ) . Poppy_Json::SLUG,
				'description'           => 'Personal Agent Protocol (PAP 1.0) discovery document describing organization identity, web access, and agent-facing APIs.',
				'representativeQueries' => self::POPPY_REPRESENTATIVE_QUERIES,
			],
		];
	}

	private function get_poppy_endpoint(): ?Poppy_Json {
		$module = $this->get_module();
		$router = $module ? $module->get_component( 'well_known_router' ) : null;

		if ( ! $router instanceof Well_Known_Router ) {
			return null;
		}

		$endpoint = $router->get_all_endpoints()[ Poppy_Json::SLUG ] ?? null;

		return $endpoint instanceof Poppy_Json ? $endpoint : null;
	}

	private function is_poppy_issuer_guard_in_progress(): bool {
		$cached = get_transient( Poppy_Issuer_Guard::TRANSIENT_KEY );

		return is_array( $cached )
			&& isset( $cached['result'] )
			&& self::POPPY_ISSUER_GUARD_IN_PROGRESS === $cached['result'];
	}

	private function build_representative_queries( string $entry_id, string $entry_type ): array {
		$builder = new Representative_Queries_Builder();

		if ( 'openapi' === $entry_type ) {
			$queries = $builder->build_queries_for_openapi();
		} else {
			$queries = $builder->build_queries_for_site();
		}

		return $builder->apply_filter_and_finalize( $queries, $entry_id, $entry_type );
	}
}
