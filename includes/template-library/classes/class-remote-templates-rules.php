<?php
namespace Elementor\TemplateLibrary\Classes;

use Elementor\Core\Common\Modules\Connect\Module as ConnectModule;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Remote templates rules.
 *
 * Core-side rules applied to the templates fetched from Elementor's remote
 * library, since the library service itself offers little filtering:
 * - Hide templates whose type or subtype matches a hidden term (link in bio by default).
 * - List free templates before Pro ones, keeping the original order within each group.
 */
class Remote_Templates_Rules {

	const DEFAULT_HIDDEN_TERMS = [ 'link in bio' ];

	/**
	 * Get the normalized terms that hide a remote template when one of them
	 * matches the template type or subtype.
	 *
	 * @return string[]
	 */
	public static function get_hidden_terms(): array {
		/**
		 * Filters the terms that hide remote library templates.
		 *
		 * A template is hidden when its type or subtype matches one of the terms.
		 * The comparison ignores case, spaces, hyphens and underscores.
		 *
		 * @param string[] $hidden_terms Hidden terms. Default `[ 'link in bio' ]`.
		 */
		$hidden_terms = apply_filters( 'elementor/template-library/remote/hidden_terms', self::DEFAULT_HIDDEN_TERMS );

		$normalized = [];

		foreach ( (array) $hidden_terms as $term ) {
			if ( ! is_scalar( $term ) ) {
				continue;
			}

			$term = self::normalize( (string) $term );

			if ( '' !== $term ) {
				$normalized[] = $term;
			}
		}

		return array_values( array_unique( $normalized ) );
	}

	/**
	 * Whether a template (prepared or raw remote data) should be hidden.
	 *
	 * @param array         $template     Template data with optional `type` and `subtype` keys.
	 * @param string[]|null $hidden_terms Optional. Normalized hidden terms from `get_hidden_terms()`,
	 *                                    to resolve the filter once when checking many templates.
	 *
	 * @return bool
	 */
	public static function is_hidden( array $template, ?array $hidden_terms = null ): bool {
		if ( null === $hidden_terms ) {
			$hidden_terms = self::get_hidden_terms();
		}

		if ( empty( $hidden_terms ) ) {
			return false;
		}

		foreach ( [ 'type', 'subtype' ] as $key ) {
			if ( empty( $template[ $key ] ) || ! is_scalar( $template[ $key ] ) ) {
				continue;
			}

			if ( in_array( self::normalize( (string) $template[ $key ] ), $hidden_terms, true ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Remove the hidden templates from a list.
	 *
	 * @param array[] $templates
	 *
	 * @return array[]
	 */
	public static function filter_hidden( array $templates ): array {
		$hidden_terms = self::get_hidden_terms();
		$visible = [];

		foreach ( $templates as $template ) {
			if ( is_array( $template ) && self::is_hidden( $template, $hidden_terms ) ) {
				continue;
			}

			$visible[] = $template;
		}

		return $visible;
	}

	/**
	 * Whether a prepared remote template is free (not Pro / not locked).
	 *
	 * @param array $template Prepared template data.
	 *
	 * @return bool
	 */
	public static function is_free( array $template ): bool {
		if ( isset( $template['accessTier'] ) ) {
			return ConnectModule::ACCESS_TIER_FREE === $template['accessTier'];
		}

		if ( isset( $template['isPro'] ) ) {
			return empty( $template['isPro'] );
		}

		return true;
	}

	/**
	 * Move the free templates before the Pro ones, keeping the order within each group.
	 *
	 * @param array[] $templates
	 *
	 * @return array[]
	 */
	public static function sort_free_first( array $templates ): array {
		$free = [];
		$pro = [];

		foreach ( $templates as $template ) {
			if ( is_array( $template ) && self::is_free( $template ) ) {
				$free[] = $template;
			} else {
				$pro[] = $template;
			}
		}

		return array_merge( $free, $pro );
	}

	/**
	 * Apply all the rules to a list of prepared remote templates.
	 *
	 * @param array[] $templates
	 *
	 * @return array[]
	 */
	public static function apply( array $templates ): array {
		return self::sort_free_first( self::filter_hidden( $templates ) );
	}

	/**
	 * Remove hidden types and hidden categories from the library `types_data` config,
	 * so the category filter never offers a hidden subtype.
	 *
	 * @param array $types_data Library config keyed by template type.
	 *
	 * @return array
	 */
	public static function filter_types_data( array $types_data ): array {
		$hidden_terms = self::get_hidden_terms();
		$filtered = [];

		foreach ( $types_data as $type => $type_data ) {
			if ( self::is_hidden( [ 'type' => $type ], $hidden_terms ) ) {
				continue;
			}

			if ( is_array( $type_data ) && ! empty( $type_data['categories'] ) && is_array( $type_data['categories'] ) ) {
				$type_data['categories'] = array_values( array_filter( $type_data['categories'], function ( $category ) use ( $hidden_terms ) {
					return ! self::is_hidden( [ 'subtype' => $category ], $hidden_terms );
				} ) );
			}

			$filtered[ $type ] = $type_data;
		}

		return $filtered;
	}

	private static function normalize( string $term ): string {
		return (string) preg_replace( '/[^a-z0-9]+/', '', strtolower( $term ) );
	}
}
