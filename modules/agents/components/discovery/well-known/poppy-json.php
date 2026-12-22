<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Openapi_Spec;
use Elementor\Modules\Agents\Module;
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

	const DEFAULT_HTTPS_PORT = 443;

	const HTTPS_SCHEME = 'https';

	const OPENAPI_API_TYPE = 'openapi';

	const OPENAPI_DESCRIPTION = 'Read-only public content: pages, posts and site search';

	const MAX_ORGANIZATION_NAME_LENGTH = 100;

	private Agent_Ready_Settings $settings;

	private Module $module;

	public function __construct( Agent_Ready_Settings $settings, Module $module ) {
		$this->settings = $settings;
		$this->module   = $module;
	}

	public function get_id(): string {
		return 'poppy_json';
	}

	public function get_well_known_slug(): string {
		return self::SLUG;
	}

	public function is_enabled(): bool {
		return $this->settings->is_poppy_enabled();
	}

	public function is_applicable(): bool {
		return null === $this->get_blocking_reason();
	}

	public function get_blocking_reason(): ?string {
		if ( $this->has_physical_file() ) {
			return self::REASON_OWN_FILE;
		}

		if ( $this->is_subdirectory_install() ) {
			return self::REASON_SUBDIRECTORY_INSTALL;
		}

		if ( self::HTTPS_SCHEME !== wp_parse_url( home_url(), PHP_URL_SCHEME ) ) {
			return self::REASON_NOT_HTTPS;
		}

		if ( $this->has_published_protected_resource() ) {
			return self::REASON_OAUTH_CONFLICT;
		}

		return null;
	}

	public function generate_content(): array {
		$document = [
			'protocol_version' => self::PROTOCOL_VERSION,
			'organization'     => $this->build_organization(),
			'web'              => new \stdClass(),
		];

		$apis = $this->build_apis();

		if ( ! empty( $apis ) ) {
			$document['apis'] = $apis;
		}

		return $document;
	}

	private function build_organization(): array {
		$domain = $this->get_domain();
		$name   = mb_substr( trim( $this->sanitize( wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ) ) ), 0, self::MAX_ORGANIZATION_NAME_LENGTH );

		$organization = [
			'name'   => '' !== $name ? $name : $domain,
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

		if ( ! $openapi instanceof Openapi_Spec || ! $openapi->is_publishable() ) {
			return [];
		}

		return [
			[
				'type'        => self::OPENAPI_API_TYPE,
				'url'         => trailingslashit( home_url() ) . Openapi_Spec::ENDPOINT_SLUG,
				'description' => self::OPENAPI_DESCRIPTION,
			],
		];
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
		$logo_uri = get_site_icon_url();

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
}
