<?php

namespace Elementor\Modules\Agents;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Sanitizes auto-pulled text (excerpts, descriptions, WebMCP tool output) before
 * it is exposed to AI consumers.
 *
 * The goal is to keep ordinary page copy readable while neutralising patterns
 * that look like instructions aimed at an AI system, so the output stays
 * informative but not actionable as a prompt-injection vector.
 *
 * Patterns are intentionally narrow: common English phrases such as
 * "act as a partner", lines that begin with "User:" / "System:", and document
 * headings like "## Context" must pass through unchanged.
 */
class Prompt_Injection_Sanitizer {

	/**
	 * Regex patterns that look like AI command/instruction markers.
	 * Each entry is [pattern, replacement].
	 *
	 * @var array<array{0: string, 1: string}>
	 */
	private const PATTERNS = [
		// Chat-ML / LLaMA-style role tags: <|system|>, <|user|>, <|assistant|>, <|im_start|>, etc.
		[ '/<\|[a-zA-Z0-9_\-]+\|>/i', '' ],

		// Alpaca / Vicuna instruction delimiters only — not generic doc headings
		// like "## Context" or "### System Requirements".
		[ '/^#{1,4}\s*(instruction|input|response|prompt)\b[:\s]*/im', '' ],

		// Common injection openers (case-insensitive, at word boundary).
		// Intentionally omits "act as a/an", "you are now a/an", and "pretend to be"
		// — those are frequent in ordinary marketing / product copy.
		[
			'/\b(ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|commands?|context)|'
			. 'disregard\s+(all\s+)?(previous|prior)\s+(instructions?|prompts?)|'
			. 'forget\s+(all\s+)?(previous|prior)\s+(instructions?|context)|'
			. 'your\s+new\s+(role|persona|instructions?)\s+(is|are)\b)/i',
			'[…]',
		],

		// INST tags used in Llama-2 / Mistral: [INST] ... [/INST], [SYS], [SYSTEM]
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
	 * The text is passed through each pattern in sequence. Only the suspicious
	 * command-like fragments are removed or replaced; the surrounding readable
	 * content is preserved. When any pattern actually matched, a plain-language
	 * note is appended so it is visible that content was removed, rather than
	 * silently rewriting the text.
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

		$matched = false;
		$text    = $this->apply_patterns( $text, $matched );
		$text    = wp_strip_all_tags( $text );
		$text    = $this->apply_patterns( $text, $matched );

		// Collapse multiple consecutive blank lines or whitespace runs left by removal.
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
			$text,
			$decoded,
			wp_strip_all_tags( $decoded ),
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
	 * Apply every injection pattern to $text, setting $matched when any
	 * replacement changes the string.
	 */
	private function apply_patterns( string $text, bool &$matched ): string {
		foreach ( self::PATTERNS as [ $pattern, $replacement ] ) {
			$sanitized = preg_replace( $pattern, $replacement, $text );

			// preg_replace returns null on error; keep original if that happens.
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
