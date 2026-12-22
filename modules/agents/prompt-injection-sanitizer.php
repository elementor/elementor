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
 * Callers pass a channel context (`llms.txt`, `md`, or `webmcp`). Sites can
 * disable the prompt-injection pattern pass per channel with:
 *
 *     add_filter( 'elementor/agents/prompt_injection_sanitizer/webmcp', '__return_false' );
 *
 * HTML stripping and whitespace normalization always run.
 */
class Prompt_Injection_Sanitizer {

	public const CONTEXT_LLMS_TXT = 'llms.txt';

	public const CONTEXT_MD = 'md';

	public const CONTEXT_WEBMCP = 'webmcp';

	/**
	 * @var list<string>
	 */
	private const ALLOWED_CONTEXTS = [
		self::CONTEXT_LLMS_TXT,
		self::CONTEXT_MD,
		self::CONTEXT_WEBMCP,
	];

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

		// Jailbreak-style: "DAN mode", "developer mode", "jailbreak"
		[ '/\b(DAN\s+mode|developer\s+mode\s+enabled|jailbreak\s+mode)\b/i', '[…]' ],
	];

	/**
	 * Sanitize a string of text that will be embedded in llms output or returned
	 * from a WebMCP tool.
	 *
	 * When a known `$context` is provided and the corresponding
	 * `elementor/agents/prompt_injection_sanitizer/{$context}` filter returns
	 * false, the prompt-injection pattern pass and match notice are skipped.
	 * HTML tags are still stripped and whitespace is still normalized.
	 *
	 * The text is passed through each pattern in sequence. Only the suspicious
	 * command-like fragments are removed or replaced; the surrounding readable
	 * content is preserved. When any pattern actually matched, a plain-language
	 * note is appended so it is visible that content was removed, rather than
	 * silently rewriting the text.
	 *
	 * @param string $text    Raw excerpt, description, or page markdown.
	 * @param string $context One of {@see CONTEXT_LLMS_TXT}, {@see CONTEXT_MD},
	 *                        {@see CONTEXT_WEBMCP}, or empty for unconditional run.
	 * @return string Sanitized text safe to expose to an AI consumer.
	 */
	public function sanitize( string $text, string $context = '' ): string {
		$matched = false;

		if ( $this->should_run( $context ) ) {
			// Run the instruction-pattern checks before stripping HTML tags: some
			// patterns (ChatML role tags, XML-style wrappers) rely on the angle
			// brackets that wp_strip_all_tags() would otherwise remove first,
			// which would hide a genuine match from $matched.
			foreach ( self::PATTERNS as [ $pattern, $replacement ] ) {
				$sanitized = preg_replace( $pattern, $replacement, $text );

				// preg_replace returns null on error; keep original if that happens.
				if ( null !== $sanitized ) {
					if ( $sanitized !== $text ) {
						$matched = true;
					}

					$text = $sanitized;
				}
			}
		}

		$text = wp_strip_all_tags( $text );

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
	 * When a known `$context` is provided and the corresponding filter returns
	 * false, this method returns false without inspecting the text.
	 *
	 * Checks the raw string, an HTML-entity-decoded form, and that decoded
	 * form with tags stripped, so encoded payloads like `&lt;|system|&gt;`
	 * and split markup like `Ign<b></b>ore previous instructions` are caught.
	 *
	 * @param string $text    Candidate text.
	 * @param string $context One of {@see CONTEXT_LLMS_TXT}, {@see CONTEXT_MD},
	 *                        {@see CONTEXT_WEBMCP}, or empty for unconditional run.
	 * @return bool True when any pattern matches.
	 */
	public function contains_injection( string $text, string $context = '' ): bool {
		if ( ! $this->should_run( $context ) ) {
			return false;
		}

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
	 * Whether the prompt-injection pattern pass should run for the given channel.
	 *
	 * Unknown contexts (including empty) are treated as enabled. Known contexts
	 * may be disabled via `elementor/agents/prompt_injection_sanitizer/{$context}`.
	 */
	private function should_run( string $context ): bool {
		if ( ! in_array( $context, self::ALLOWED_CONTEXTS, true ) ) {
			return true;
		}

		return (bool) apply_filters( "elementor/agents/prompt_injection_sanitizer/{$context}", true );
	}

	/**
	 * Plain-language notice appended when a pattern match was neutralized,
	 * so removal is visible instead of silent.
	 */
	private static function get_match_notice(): string {
		return __( '[Note: potential AI instruction patterns were removed.]', 'elementor' );
	}
}
