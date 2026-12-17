<?php

namespace Elementor\Modules\Agents\Components\Discovery\Well_Known;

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

	const DIGEST_PATTERN = '/^sha256:[a-f0-9]{64}$/';

	const MAX_DESCRIPTION_LENGTH = 1024;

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
		/**
		 * Filters the Agent Skills Discovery index entries (RFC v0.2.0).
		 *
		 * Each entry MUST be an associative array with:
		 * - name (string): skill identifier
		 * - type (string): "skill-md" or "archive"
		 * - description (string): max 1024 characters
		 * - url (string): absolute, path-absolute, or relative artifact URL
		 * - digest (string): sha256:{64 lowercase hex characters}
		 *
		 * Invalid entries are dropped. This is the sole filter for the index;
		 * the previous `elementor/agents/agent_skills` and
		 * `elementor/agents/agent_skills/entries` filters are removed (breaking
		 * change for callers of those hooks).
		 *
		 * @param array[] $skills RFC-format skill entries. Empty by default.
		 */
		$skills = apply_filters( 'elementor/agents/agent_skills/index_entries', [] );

		if ( ! is_array( $skills ) ) {
			return [];
		}

		$validated = [];

		foreach ( $skills as $skill ) {
			if ( ! is_array( $skill ) ) {
				continue;
			}

			$entry = $this->validate_skill_entry( $skill );

			if ( null !== $entry ) {
				$validated[] = $entry;
			}
		}

		return array_values( $validated );
	}

	/**
	 * @param array $skill Raw skill candidate.
	 * @return array|null Validated entry, or null when invalid.
	 */
	private function validate_skill_entry( array $skill ): ?array {
		foreach ( [ 'name', 'type', 'description', 'url', 'digest' ] as $field ) {
			if ( ! isset( $skill[ $field ] ) || ! is_string( $skill[ $field ] ) || '' === $skill[ $field ] ) {
				return null;
			}
		}

		if ( ! in_array( $skill['type'], self::ALLOWED_TYPES, true ) ) {
			return null;
		}

		if ( strlen( $skill['description'] ) > self::MAX_DESCRIPTION_LENGTH ) {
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
		if ( 0 === strpos( $url, '/' ) ) {
			return false === strpos( $url, ' ' );
		}

		if ( preg_match( '#^[a-z][a-z0-9+.-]*:#i', $url ) ) {
			return false !== filter_var( $url, FILTER_VALIDATE_URL );
		}

		return '' !== $url && false === strpos( $url, ' ' );
	}
}
