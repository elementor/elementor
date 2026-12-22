<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

use Elementor\Modules\Agents\Prompt_Injection_Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Agent Skills Discovery Index — /.well-known/agent-skills/index.json
 *
 * Serves the Cloudflare Agent Skills Discovery RFC v0.2.0 index. Built-in
 * Elementor MCP admin/editing tools and WebMCP tools are not listed here;
 * public skills are contributed only through the validated filter.
 *
 * @see https://github.com/cloudflare/agent-skills-discovery-rfc
 */
class Agent_Skills extends Abstract_Well_Known_Endpoint {

	const SCHEMA_URI = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

	const INDEX_SLUG = 'agent-skills/index.json';

	const LEGACY_SLUG = 'agent-skills';

	const TYPE_SKILL_MD = 'skill-md';

	const TYPE_ARCHIVE = 'archive';

	const ALLOWED_TYPES = [ self::TYPE_SKILL_MD, self::TYPE_ARCHIVE ];

	const DIGEST_PATTERN = '/^sha256:[a-f0-9]{64}\z/';

	const NAME_PATTERN = '/^(?!-)(?!.*--)[a-z0-9-]{1,64}(?<!-)\z/';

	const MAX_DESCRIPTION_LENGTH = 1024;

	const LEGACY_DOCUMENT_FILTER = 'elementor/agents/agent_skills';

	const LEGACY_ENTRIES_FILTER = 'elementor/agents/agent_skills/entries';

	const INDEX_ENTRIES_FILTER = 'elementor/agents/agent_skills/index_entries';

	const LEGACY_FILTERS_REMOVED_VERSION = '4.5.0';

	public function get_id(): string {
		return 'agent_skills';
	}

	public function get_well_known_slug(): string {
		return self::INDEX_SLUG;
	}

	/**
	 * Old path /.well-known/agent-skills redirects (301) to the RFC index path.
	 *
	 * @return string[]
	 */
	public function get_legacy_redirect_slugs(): array {
		return [ self::LEGACY_SLUG ];
	}

	/**
	 * @return array<string, string>
	 */
	protected function get_extra_response_headers(): array {
		return [
			'Access-Control-Allow-Origin' => '*',
		];
	}

	public function is_applicable(): bool {
		return true;
	}

	/**
	 * RFC-format skill entries after filter validation.
	 *
	 * @return array[]
	 */
	public function get_skills(): array {
		return $this->collect_skills();
	}

	public function has_skills(): bool {
		return ! empty( $this->get_skills() );
	}

	protected function generate_content(): array {
		return [
			'$schema' => self::SCHEMA_URI,
			'skills'  => $this->collect_skills(),
		];
	}

	/**
	 * @return array[]
	 */
	private function collect_skills(): array {
		$this->maybe_warn_legacy_filters();

		/**
		 * Filters the Agent Skills Discovery index entries (RFC v0.2.0).
		 *
		 * Each entry MUST be an associative array with:
		 * - name (string): skill identifier matching RFC naming rules
		 * - type (string): "skill-md" or "archive"
		 * - description (string): max 1024 UTF-8 characters; prompt-injection
		 *   matches are dropped (no [Note] annotations)
		 * - url (string): https absolute, path-absolute, or relative artifact URL
		 * - digest (string): sha256:{64 lowercase hex characters}
		 *
		 * Invalid entries are dropped. This is the sole filter for the index;
		 * the previous `elementor/agents/agent_skills` and
		 * `elementor/agents/agent_skills/entries` filters are removed (breaking
		 * change for callers of those hooks).
		 *
		 * @param array[] $skills RFC-format skill entries. Empty by default.
		 */
		$skills = apply_filters( self::INDEX_ENTRIES_FILTER, [] );

		if ( ! is_array( $skills ) ) {
			return [];
		}

		$validated = [];
		$sanitizer = new Prompt_Injection_Sanitizer();

		foreach ( $skills as $skill ) {
			if ( ! is_array( $skill ) ) {
				continue;
			}

			$entry = $this->validate_skill_entry( $skill, $sanitizer );

			if ( null !== $entry ) {
				$validated[] = $entry;
			}
		}

		return array_values( $validated );
	}

	private function maybe_warn_legacy_filters(): void {
		if ( has_filter( self::LEGACY_DOCUMENT_FILTER ) ) {
			_deprecated_hook(
				esc_html( self::LEGACY_DOCUMENT_FILTER ),
				esc_html( self::LEGACY_FILTERS_REMOVED_VERSION ),
				esc_html( self::INDEX_ENTRIES_FILTER ),
				esc_html( self::get_legacy_filter_removal_message() )
			);
		}

		if ( has_filter( self::LEGACY_ENTRIES_FILTER ) ) {
			_deprecated_hook(
				esc_html( self::LEGACY_ENTRIES_FILTER ),
				esc_html( self::LEGACY_FILTERS_REMOVED_VERSION ),
				esc_html( self::INDEX_ENTRIES_FILTER ),
				esc_html( self::get_legacy_filter_removal_message() )
			);
		}
	}

	private static function get_legacy_filter_removal_message(): string {
		return __(
			'This filter was removed and its output is ignored. Use the elementor/agents/agent_skills/index_entries filter instead.',
			'elementor'
		);
	}

	/**
	 * @param array                      $skill     Raw skill candidate.
	 * @param Prompt_Injection_Sanitizer $sanitizer Injection checker.
	 * @return array|null Validated entry, or null when invalid.
	 */
	private function validate_skill_entry( array $skill, Prompt_Injection_Sanitizer $sanitizer ): ?array {
		foreach ( [ 'name', 'type', 'description', 'url', 'digest' ] as $field ) {
			if ( ! isset( $skill[ $field ] ) || ! is_string( $skill[ $field ] ) || '' === $skill[ $field ] ) {
				return null;
			}
		}

		if ( 1 !== preg_match( self::NAME_PATTERN, $skill['name'] ) ) {
			return null;
		}

		if ( ! in_array( $skill['type'], self::ALLOWED_TYPES, true ) ) {
			return null;
		}

		if ( $sanitizer->contains_injection( $skill['description'], Prompt_Injection_Sanitizer::CONTEXT_LLMS_TXT ) ) {
			return null;
		}

		if ( mb_strlen( $skill['description'], 'UTF-8' ) > self::MAX_DESCRIPTION_LENGTH ) {
			return null;
		}

		if ( ! $this->is_valid_skill_url( $skill['url'] ) ) {
			return null;
		}

		if ( 1 !== preg_match( self::DIGEST_PATTERN, $skill['digest'] ) ) {
			return null;
		}

		return [
			'name'        => $skill['name'],
			'type'        => $skill['type'],
			'description' => $skill['description'],
			'url'         => $skill['url'],
			'digest'      => $skill['digest'],
		];
	}

	private function is_valid_skill_url( string $url ): bool {
		if ( 0 === strpos( $url, '//' ) ) {
			return false;
		}

		if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $url ) ) {
			if ( 0 !== stripos( $url, 'https:' ) ) {
				return false;
			}

			return false !== filter_var( $url, FILTER_VALIDATE_URL );
		}

		return $this->is_valid_relative_url( $url );
	}

	/**
	 * Validate relative or path-absolute URI-reference syntax per RFC 3986.
	 *
	 * Accepts path-absolute and path-noscheme references with optional query
	 * and fragment, rejecting control bytes, invalid percent-encodings, and
	 * colons in the first segment of a relative path.
	 *
	 * @param string $url Candidate relative or path-absolute URL.
	 * @return bool
	 */
	private function is_valid_relative_url( string $url ): bool {
		$pct = '%[0-9A-Fa-f]{2}';
		$pchar_nc = '(?:[A-Za-z0-9\-._~!$&\'()*+,;=@]|' . $pct . ')';
		$pchar = '(?:[A-Za-z0-9\-._~!$&\'()*+,;=:@]|' . $pct . ')';
		$qchar = '(?:[A-Za-z0-9\-._~!$&\'()*+,;=:@\/?]|' . $pct . ')';

		$path_absolute = '\/(?:' . $pchar . '+(?:\/' . $pchar . '*)*)?';
		$path_noscheme = $pchar_nc . '+(?:\/' . $pchar . '*)*';

		$pattern = '/^(?:' . $path_absolute . '|' . $path_noscheme . ')(?:\?' . $qchar . '*)?(?:#' . $qchar . '*)?\z/';

		return 1 === preg_match( $pattern, $url );
	}
}
