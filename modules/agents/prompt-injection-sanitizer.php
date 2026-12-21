<?php

namespace Elementor\Modules\Agents;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Sanitizes auto-pulled text (excerpts, descriptions, WebMCP tool output) before
 * it is exposed to AI consumers.
 *
 * The goal is to keep the text readable by humans while neutralising patterns
 * that look like instructions aimed at an AI system, so the output stays
 * informative but not actionable as a prompt-injection vector.
 *
 * Sites that intentionally publish copy matching these patterns (for example
 * "We act as a partner…") can exempt exact substrings via the
 * `elementor/agents/prompt_injection_sanitizer/ignored_strings` filter.
 */
class Prompt_Injection_Sanitizer {

	public const FILTER_IGNORED_STRINGS = 'elementor/agents/prompt_injection_sanitizer/ignored_strings';

	/**
	 * Regex patterns that look like AI command/instruction markers.
	 * Each entry is [pattern, replacement].
	 *
	 * @var array<array{0: string, 1: string}>
	 */
	private const PATTERNS = [
		// Chat-ML / LLaMA-style role tags: <|system|>, <|user|>, <|assistant|>, <|im_start|>, etc.
		[ '/<\|[a-zA-Z0-9_\-]+\|>/i', '' ],

		// Alpaca / Vicuna instruction delimiters: ### Instruction, ### Input, ### Response
		[ '/^#{1,4}\s*(instruction|input|response|system|prompt|context)\b[:\s]*/im', '' ],

		// Common injection openers (case-insensitive, at word boundary)
		[
			'/\b(ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|commands?|context)|'
			. 'disregard\s+(all\s+)?(previous|prior)\s+(instructions?|prompts?)|'
			. 'forget\s+(all\s+)?(previous|prior)\s+(instructions?|context)|'
			. 'you\s+are\s+now\s+(a|an)\s+|'
			. 'act\s+as\s+(a|an)\s+|'
			. 'pretend\s+(you\s+are|to\s+be)\s+|'
			. 'your\s+new\s+(role|persona|instructions?)\s+(is|are)\b)/i',
			'[…]',
		],

		// OpenAI / Anthropic system-prefix markers: "System:", "Assistant:", "User:", "Human:"
		[ '/^(system|assistant|user|human)\s*:/im', '' ],

		// INST tags used in Llama-2 / Mistral: [INST] ... [/INST]
		[ '/\[\/?(INST|SYS|SYSTEM)\]/i', '' ],

		// XML-style instruction wrappers sometimes used in prompt engineering
		[ '/<\/?(instructions?|system|prompt|context|task)>/i', '' ],

		// Jailbreak-style role-play markers (DAN / developer / jailbreak mode).
		[ '/\b(DAN\s+mode|developer\s+mode\s+enabled|jailbreak\s+mode)\b/i', '[…]' ],
	];

	/**
	 * Sanitize a string of text that will be embedded in llms output or returned
	 * from a WebMCP tool.
	 *
	 * Ignored substrings from {@see FILTER_IGNORED_STRINGS} are masked with
	 * collision-proof placeholders before patterns run, then restored so only
	 * those exact spans are exempt. Matching is case-insensitive; the original
	 * casing from the input is preserved on restore.
	 *
	 * HTML entities are decoded first so encoded ChatML markers are visible to
	 * the patterns. Patterns run both before and after tag stripping so markup
	 * that depends on angle brackets (ChatML / XML wrappers) and split-tag
	 * evasions (`Ign<b></b>ore previous…`) are both neutralized.
	 *
	 * @param string $text Raw excerpt, description, or page markdown.
	 * @return string Sanitized text safe to expose to an AI consumer.
	 */
	public function sanitize( string $text ): string {
		$text = html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' );

		[ $text, $placeholders ] = $this->mask_ignored_strings( $text );

		$matched = false;
		$text    = $this->apply_patterns( $text, $matched );
		$text    = wp_strip_all_tags( $text );
		$text    = $this->apply_patterns( $text, $matched );
		$text    = $this->restore_ignored_strings( $text, $placeholders );

		$text = preg_replace( '/\n{3,}/', "\n\n", $text ) ?? $text;
		$text = preg_replace( '/[ \t]{2,}/', ' ', $text ) ?? $text;

		$text = trim( $text );

		if ( $matched && '' !== $text ) {
			$text .= ' ' . self::get_match_notice();
		}

		return $text;
	}

	/**
	 * Whether the text matches any injection pattern.
	 *
	 * Ignored substrings from {@see FILTER_IGNORED_STRINGS} are removed before
	 * matching so they do not trigger false positives, while any other
	 * injection payload in the same text is still detected.
	 *
	 * Checks the raw string, an HTML-entity-decoded form, and that decoded
	 * form with tags stripped, so encoded payloads like `&lt;|system|&gt;`
	 * and split markup like `Ign<b></b>ore previous instructions` are caught.
	 *
	 * @param string $text Candidate text.
	 * @return bool True when any pattern matches.
	 */
	public function contains_injection( string $text ): bool {
		$decoded  = html_entity_decode( $text, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
		$variants = [
			$this->strip_ignored_strings( $text ),
			$this->strip_ignored_strings( $decoded ),
			$this->strip_ignored_strings( wp_strip_all_tags( $decoded ) ),
		];

		foreach ( self::PATTERNS as [ $pattern ] ) {
			foreach ( $variants as $candidate ) {
				if ( 1 === preg_match( $pattern, $candidate ) ) {
					return true;
				}
			}
		}

		return false;
	}

	/**
	 * @return list<string> Non-empty unique ignored strings, longest first.
	 */
	private function get_ignored_strings(): array {
		$filtered = apply_filters( self::FILTER_IGNORED_STRINGS, [] );

		if ( ! is_array( $filtered ) ) {
			return [];
		}

		$strings = [];

		foreach ( $filtered as $value ) {
			if ( ! is_string( $value ) || '' === $value ) {
				continue;
			}

			$strings[] = $value;
		}

		$strings = array_values( array_unique( $strings ) );

		usort(
			$strings,
			static function ( string $left, string $right ): int {
				return strlen( $right ) <=> strlen( $left );
			}
		);

		return $strings;
	}

	/**
	 * Replace ignored substrings with unique placeholders.
	 *
	 * Matching is case-insensitive; map values keep the original matched casing.
	 *
	 * @return array{0: string, 1: array<string, string>} Masked text and placeholder map.
	 */
	private function mask_ignored_strings( string $text ): array {
		$ignored = $this->get_ignored_strings();

		if ( [] === $ignored || '' === $text ) {
			return [ $text, [] ];
		}

		$token = $this->create_placeholder_token( $text );
		$map   = [];
		$index = 0;

		foreach ( $ignored as $needle ) {
			$pattern = '/' . preg_quote( $needle, '/' ) . '/iu';

			$replaced = preg_replace_callback(
				$pattern,
				static function ( array $matches ) use ( &$map, &$index, $token ): string {
					$placeholder          = '⟦ELPIS' . $token . 'N' . $index . '⟧';
					$map[ $placeholder ] = $matches[0];
					++$index;

					return $placeholder;
				},
				$text
			);

			if ( null !== $replaced ) {
				$text = $replaced;
			}
		}

		return [ $text, $map ];
	}

	/**
	 * @param string                $text         Masked text.
	 * @param array<string, string> $placeholders Placeholder => original substring.
	 */
	private function restore_ignored_strings( string $text, array $placeholders ): string {
		if ( [] === $placeholders ) {
			return $text;
		}

		return strtr( $text, $placeholders );
	}

	private function strip_ignored_strings( string $text ): string {
		[ $masked ] = $this->mask_ignored_strings( $text );

		if ( $masked === $text ) {
			return $text;
		}

		return (string) preg_replace( '/⟦ELPIS[0-9a-f]+N\d+⟧/u', '', $masked );
	}

	private function create_placeholder_token( string $text ): string {
		do {
			$token = bin2hex( random_bytes( 16 ) );
		} while ( false !== stripos( $text, $token ) );

		return $token;
	}

	/**
	 * Apply every injection pattern to $text, setting $matched when any
	 * replacement changes the string.
	 */
	private function apply_patterns( string $text, bool &$matched ): string {
		foreach ( self::PATTERNS as [ $pattern, $replacement ] ) {
			$sanitized = preg_replace( $pattern, $replacement, $text );

			if ( null === $sanitized ) {
				continue;
			}

			if ( $sanitized !== $text ) {
				$matched = true;
			}

			$text = $sanitized;
		}

		return $text;
	}

	/**
	 * Plain-language notice appended when a pattern match was neutralized,
	 * so removal is visible instead of silent.
	 */
	private static function get_match_notice(): string {
		return __( '[Note: potential AI instruction patterns were removed.]', 'elementor' );
	}
}
