<?php

namespace Elementor\Modules\Agents\Components\Discovery\Poppy;

use Elementor\Modules\Agents\Agent_Ready_Settings;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Poppy_Json;
use Elementor\Modules\Agents\Components\Discovery\Well_Known\Well_Known_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Poppy_Status {

	const STATE_OFF = 'off';

	const STATE_LIVE = 'live';

	const STATE_ERROR = 'error';

	const STATE_NOT_APPLICABLE = 'not_applicable';

	const STATE_UNKNOWN = 'unknown';

	const REASON_DISCOVERY_OFF = 'discovery_off';

	const NOT_APPLICABLE_REASONS = [
		Poppy_Json::REASON_OWN_FILE,
		Poppy_Json::REASON_SUBDIRECTORY_INSTALL,
	];

	const SELF_CHECK_ERRORS = [
		Poppy_Self_Check::RESULT_REDIRECTED,
		Poppy_Self_Check::RESULT_CACHE_SERVING_HTML,
		Poppy_Self_Check::RESULT_STALE_CACHE,
	];

	private Agent_Ready_Settings $settings;

	private Poppy_Json $poppy_json;

	private Poppy_Self_Check $self_check;

	public function __construct( Agent_Ready_Settings $settings, Poppy_Json $poppy_json, Poppy_Self_Check $self_check ) {
		$this->settings   = $settings;
		$this->poppy_json = $poppy_json;
		$this->self_check = $self_check;
	}

	/**
	 * @return array{state: string, reason: ?string, message: string}
	 */
	public function resolve( bool $verify_live = false, ?array $document = null ): array {
		if ( ! $this->settings->is_module_active( Agent_Ready_Settings::MODULE_AGENT_DISCOVERY ) ) {
			return $this->build( self::STATE_NOT_APPLICABLE, self::REASON_DISCOVERY_OFF );
		}

		$blocking_reason = $this->poppy_json->get_blocking_reason();

		if ( in_array( $blocking_reason, self::NOT_APPLICABLE_REASONS, true ) ) {
			return $this->build( self::STATE_NOT_APPLICABLE, $blocking_reason );
		}

		if ( ! $this->settings->is_poppy_enabled() ) {
			return $this->build( self::STATE_OFF );
		}

		if ( null !== $blocking_reason ) {
			return $this->build( self::STATE_ERROR, $blocking_reason );
		}

		return $verify_live ? $this->verify_live( $document ?? $this->get_document() ) : $this->build( self::STATE_LIVE );
	}

	public function get_file_url(): string {
		return home_url( Well_Known_Router::WELL_KNOWN_PREFIX . Poppy_Json::SLUG );
	}

	public function get_site_identity_url(): string {
		if ( wp_is_block_theme() ) {
			return admin_url( 'site-editor.php' );
		}

		return admin_url( 'customize.php?autofocus[section]=title_tagline' );
	}

	public function get_document(): array {
		return $this->poppy_json->generate_content();
	}

	private function verify_live( array $document ): array {
		$result = $this->self_check->run( $this->get_file_url(), $document );

		if ( Poppy_Self_Check::RESULT_OK === $result ) {
			return $this->build( self::STATE_LIVE );
		}

		if ( in_array( $result, self::SELF_CHECK_ERRORS, true ) ) {
			return $this->build( self::STATE_ERROR, $result );
		}

		return $this->build( self::STATE_UNKNOWN, $result );
	}

	private function build( string $state, ?string $reason = null ): array {
		return [
			'state'   => $state,
			'reason'  => $reason,
			'message' => null === $reason ? '' : $this->get_message( $reason ),
		];
	}

	private function get_message( string $reason ): string {
		$messages = [
			self::REASON_DISCOVERY_OFF                  => __( 'Turn on Agent discovery to publish this file.', 'elementor' ),
			Poppy_Json::REASON_OWN_FILE                 => __( 'Your site already has its own poppy.json, so we left it as is.', 'elementor' ),
			Poppy_Json::REASON_SUBDIRECTORY_INSTALL     => __( 'Poppy needs your site at the root of its domain (like example.com, not example.com/shop).', 'elementor' ),
			Poppy_Json::REASON_NOT_HTTPS                => __( 'Poppy requires HTTPS. Switch your site address to https to publish this file.', 'elementor' ),
			Poppy_Json::REASON_MCP_CONFLICT             => __( 'We couldn’t publish your Poppy file because Elementor MCP publishes sign-in details that Poppy can’t use yet. Turn off Elementor MCP for now, or contact support.', 'elementor' ),
			Poppy_Json::REASON_OAUTH_CONFLICT           => __( 'We couldn’t publish your Poppy file because your site’s OAuth or sign-in settings conflict with Poppy—for example a sign-in server that doesn’t answer, or OAuth metadata that doesn’t match this domain. Check other sign-in or security plugins, or contact support.', 'elementor' ),
			Poppy_Json::REASON_OAUTH_METADATA_ERROR     => __( 'We couldn’t publish your Poppy file because /.well-known/oauth-protected-resource returned an unexpected response (for example HTML, a redirect, or an HTTP error) instead of OAuth metadata. Check security plugins, firewalls, or hosting rules that intercept .well-known paths.', 'elementor' ),
			Poppy_Self_Check::RESULT_REDIRECTED         => __( 'The file URL redirects somewhere else. Poppy needs it to answer directly.', 'elementor' ),
			Poppy_Self_Check::RESULT_CACHE_SERVING_HTML => __( 'A cache or security plugin is returning a web page at this URL instead of the file. Clear it or exclude /.well-known/poppy.json.', 'elementor' ),
			Poppy_Self_Check::RESULT_STALE_CACHE        => __( 'A cache is serving an outdated version of the file. Clear your site cache.', 'elementor' ),
			Poppy_Self_Check::RESULT_UNREACHABLE        => __( 'Elementor couldn’t reach the file from your server, so it can’t confirm it is live.', 'elementor' ),
			Poppy_Self_Check::RESULT_UNEXPECTED_STATUS  => __( 'Your server answered the file request with an unexpected error. A firewall or security plugin may be blocking it.', 'elementor' ),
		];

		return $messages[ $reason ] ?? '';
	}
}
