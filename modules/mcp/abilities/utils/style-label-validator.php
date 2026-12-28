<?php

namespace Elementor\Modules\Mcp\Abilities\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Server-side copy of the editor's label rules for global classes
 * (`editor-styles-repository/src/utils/validate-style-label.ts`) and
 * global variables (`editor-variables/src/utils/validations.ts`).
 *
 * Errors name the broken rule and suggest a valid label, so an agent can retry in one step.
 */
final class Style_Label_Validator {

	const MAX_LENGTH = 50;

	const RESERVED_CLASS_LABELS = [ 'container' ];

	public static function get_class_label_error( string $label ): ?string {
		$problem = self::find_class_label_problem( $label );

		return null === $problem ? null : self::format_error( $label, $problem, 'class' );
	}

	public static function get_variable_label_error( string $label ): ?string {
		$problem = self::find_variable_label_problem( $label );

		return null === $problem ? null : self::format_error( $label, $problem, 'variable' );
	}

	public static function suggest( string $label, string $kind = 'class' ): string {
		$suggestion = strtolower( trim( $label ) );
		$suggestion = preg_replace( '/[^a-z0-9_-]+/', '-', $suggestion );
		$suggestion = preg_replace( '/-{2,}/', '-', $suggestion );
		$suggestion = preg_replace( '/^[^a-z]+/', '', $suggestion );
		$suggestion = rtrim( substr( $suggestion, 0, self::MAX_LENGTH ), '-_' );

		if ( 'class' === $kind && in_array( $suggestion, self::RESERVED_CLASS_LABELS, true ) ) {
			$suggestion = 'u-' . $suggestion;
		}

		return $suggestion;
	}

	private static function find_class_label_problem( string $label ): ?string {
		if ( strlen( $label ) > self::MAX_LENGTH ) {
			/* translators: %d: Maximum label length. */
			return sprintf( __( 'class names can have up to %d characters', 'elementor' ), self::MAX_LENGTH );
		}

		if ( preg_match( '/^[0-9]/', $label ) ) {
			return __( 'class names must start with a letter', 'elementor' );
		}

		if ( preg_match( '/\s/', $label ) ) {
			return __( 'class names can\'t contain spaces', 'elementor' );
		}

		if ( ! preg_match( '/^[a-zA-Z0-9_-]+$/', $label ) ) {
			return __( 'class names can only use letters, digits, `-` and `_`', 'elementor' );
		}

		if ( 0 === strpos( $label, '--' ) ) {
			return __( 'class names can\'t start with `--`, which is reserved for custom properties', 'elementor' );
		}

		if ( preg_match( '/^-[0-9]/', $label ) ) {
			return __( 'class names can\'t start with a hyphen followed by a digit', 'elementor' );
		}

		if ( in_array( $label, self::RESERVED_CLASS_LABELS, true ) ) {
			return __( 'this name is reserved', 'elementor' );
		}

		return null;
	}

	private static function find_variable_label_problem( string $label ): ?string {
		if ( strlen( $label ) > self::MAX_LENGTH ) {
			/* translators: %d: Maximum label length. */
			return sprintf( __( 'variable names can have up to %d characters', 'elementor' ), self::MAX_LENGTH );
		}

		if ( ! preg_match( '/^[a-zA-Z0-9_-]+$/', $label ) ) {
			return __( 'variable names can only use letters, digits, `-` and `_`', 'elementor' );
		}

		if ( ! preg_match( '/[a-zA-Z0-9]/', $label ) ) {
			return __( 'variable names need at least one letter or digit', 'elementor' );
		}

		return null;
	}

	private static function format_error( string $label, string $problem, string $kind ): string {
		$suggestion = self::suggest( $label, $kind );

		if ( '' === $suggestion ) {
			/* translators: 1: The rejected label, 2: Why it was rejected. */
			return sprintf( __( 'Invalid label "%1$s": %2$s.', 'elementor' ), $label, $problem );
		}

		/* translators: 1: The rejected label, 2: Why it was rejected, 3: A valid label to use instead. */
		return sprintf( __( 'Invalid label "%1$s": %2$s. Try "%3$s".', 'elementor' ), $label, $problem, $suggestion );
	}
}
