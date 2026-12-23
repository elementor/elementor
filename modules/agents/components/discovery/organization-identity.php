<?php

namespace Elementor\Modules\Agents\Components\Discovery;

use Elementor\Core\Utils\Hints;
use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;
use WpOrg\Requests\IdnaEncoder;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Shared organization identity for agent discovery documents.
 *
 * Resolves a site's display name (SEO plugins → blogname → domain) and
 * produces a normalized domain plus a did:web identifier for catalog host info.
 */
class Organization_Identity {

	const MAX_ORGANIZATION_NAME_LENGTH = 100;

	const DEFAULT_HTTPS_PORT = 443;

	const YOAST_TITLES_OPTION = 'wpseo_titles';

	const RANK_MATH_TITLES_OPTION = 'rank-math-options-titles';

	const SURERANK_SETTINGS_OPTION = 'surerank_settings';

	const SURERANK_ONBOARDING_OPTION = 'surerank_settings_onboarding';

	const YOAST_PLUGIN = 'wordpress-seo/wp-seo.php';

	const RANK_MATH_PLUGIN = 'seo-by-rank-math/rank-math.php';

	const SURERANK_PLUGIN = 'surerank/surerank.php';

	/**
	 * WP options that feed organization.name from SEO plugins.
	 * Changes must flush well-known discovery caches.
	 */
	const ORGANIZATION_NAME_OPTIONS = [
		self::YOAST_TITLES_OPTION,
		self::RANK_MATH_TITLES_OPTION,
		self::SURERANK_SETTINGS_OPTION,
		self::SURERANK_ONBOARDING_OPTION,
	];

	public function resolve_name( ?string $domain = null ): string {
		$domain = null !== $domain ? $domain : $this->get_domain();
		$seo_name = $this->get_seo_organization_name();

		if ( '' !== $seo_name ) {
			return $seo_name;
		}

		$blog_name = $this->normalize_name( get_bloginfo( 'name' ) );

		return '' !== $blog_name ? $blog_name : $domain;
	}

	public function get_domain(): string {
		$host = $this->encode_host( mb_strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ), 'UTF-8' ) );
		$port = wp_parse_url( home_url(), PHP_URL_PORT );

		if ( $port && self::DEFAULT_HTTPS_PORT !== (int) $port ) {
			return $host . ':' . $port;
		}

		return $host;
	}

	/**
	 * W3C did:web identifier for this site's host.
	 *
	 * Returns an empty string for IP addresses and unparsable/empty hosts.
	 * Non-443 ports are percent-encoded as %3A per the did:web method.
	 */
	public function get_did_web(): string {
		$home = home_url();
		$host = wp_parse_url( $home, PHP_URL_HOST );
		$port = wp_parse_url( $home, PHP_URL_PORT );

		if ( ! is_string( $host ) || '' === $host ) {
			return '';
		}

		$host_for_ip = $host;

		if ( str_starts_with( $host, '[' ) && str_ends_with( $host, ']' ) ) {
			$host_for_ip = substr( $host, 1, -1 );
		}

		if ( false !== filter_var( $host_for_ip, FILTER_VALIDATE_IP ) ) {
			return '';
		}

		$encoded_host = $this->encode_host( mb_strtolower( $host, 'UTF-8' ) );

		if ( ! $this->is_valid_ascii_hostname( $encoded_host ) ) {
			return '';
		}

		if ( $port && self::DEFAULT_HTTPS_PORT !== (int) $port ) {
			return 'did:web:' . $encoded_host . '%3A' . (int) $port;
		}

		return 'did:web:' . $encoded_host;
	}

	public function normalize_name( string $name ): string {
		$decoded = wp_specialchars_decode( $name, ENT_QUOTES );

		if ( $this->is_seo_placeholder_name( $decoded ) ) {
			return '';
		}

		$sanitizer = new Prompt_Injection_Sanitizer();

		if ( $sanitizer->contains_injection( $decoded ) ) {
			return '';
		}

		$sanitized = $sanitizer->sanitize( $decoded );

		return mb_substr( trim( $sanitized ), 0, self::MAX_ORGANIZATION_NAME_LENGTH );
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

		return $this->normalize_name( (string) ( $titles['company_name'] ?? '' ) );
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

		return $this->normalize_name( (string) ( $titles['knowledgegraph_name'] ?? '' ) );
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

				$name = $this->normalize_name( (string) ( $fields['name'] ?? '' ) );

				if ( '' !== $name ) {
					return $name;
				}
			}
		}

		$onboarding = get_option( self::SURERANK_ONBOARDING_OPTION, [] );

		if ( ! is_array( $onboarding ) ) {
			return '';
		}

		return $this->normalize_name( (string) ( $onboarding['website_name'] ?? '' ) );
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

	private function is_seo_placeholder_name( string $name ): bool {
		return (bool) preg_match( '/%[a-zA-Z0-9._-]+%/', $name );
	}

	private function encode_host( string $host ): string {
		$host = rtrim( $host, '.' );

		try {
			return IdnaEncoder::encode( $host );
		} catch ( \Exception $e ) {
			return $host;
		}
	}

	private function is_valid_ascii_hostname( string $host ): bool {
		return 1 === preg_match(
			'/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/',
			$host
		);
	}
}
