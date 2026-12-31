<?php
namespace Elementor\Core\Utils;

use Elementor\Core\Base\Document;
use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Link_Attributes_Filter {

	const SETTING_KEY = 'custom_attributes';

	const DELIMITER = ',';

	const RESERVED_NAME_PREFIXES = [
		'data-elementor-',
		'data-e-',
		'data-action-link',
		'data-wp-',
		'data-element_type',
		'data-widget_type',
		'data-settings',
	];

	private static $stored_post_ids = [];

	public static function set_stored_post_ids( array $post_ids ): void {
		self::$stored_post_ids = array_values( array_unique( array_filter( array_map( 'absint', $post_ids ) ) ) );
	}

	public static function filter_elements( array $elements ): array {
		if ( self::can_current_user_use_any_name() ) {
			return $elements;
		}

		return self::filter_elements_recursive( $elements, self::get_stored_pairs() );
	}

	private static function can_current_user_use_any_name(): bool {
		if ( ! get_current_user_id() ) {
			return true;
		}

		return Custom_Attributes_Trust::can_current_user_save_unfiltered();
	}

	private static function filter_elements_recursive( array $elements, array $stored_pairs ): array {
		foreach ( $elements as $index => $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element['settings'] ) && is_array( $element['settings'] ) ) {
				$element_pairs = $stored_pairs[ $element['id'] ?? '' ] ?? [];

				$elements[ $index ]['settings'] = self::filter_settings( $element['settings'], $element_pairs );
			}

			if ( isset( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$elements[ $index ]['elements'] = self::filter_elements_recursive( $element['elements'], $stored_pairs );
			}
		}

		return $elements;
	}

	private static function filter_settings( array $settings, array $element_pairs ): array {
		foreach ( $settings as $key => $value ) {
			if ( self::SETTING_KEY === $key && is_string( $value ) ) {
				$settings[ $key ] = self::filter_string( $value, $element_pairs );

				continue;
			}

			if ( is_array( $value ) ) {
				$settings[ $key ] = self::filter_settings( $value, $element_pairs );
			}
		}

		return $settings;
	}

	private static function filter_string( string $attributes_string, array $element_pairs ): string {
		$kept = [];

		foreach ( explode( self::DELIMITER, $attributes_string ) as $attribute ) {
			$pair = self::parse_pair( $attribute );

			if ( $pair && ! self::is_allowed_name( $pair['name'] ) && ! isset( $element_pairs[ $pair['id'] ] ) ) {
				continue;
			}

			$kept[] = $attribute;
		}

		return implode( self::DELIMITER, $kept );
	}

	private static function is_allowed_name( string $name ): bool {
		foreach ( self::RESERVED_NAME_PREFIXES as $prefix ) {
			if ( 0 === strpos( $name, $prefix ) ) {
				return false;
			}
		}

		return Utils::is_allowed_custom_attribute_name( $name );
	}

	private static function parse_pair( string $attribute ): ?array {
		$parsed = Utils::parse_custom_attributes( $attribute, self::DELIMITER );

		if ( ! $parsed ) {
			return null;
		}

		$name = (string) array_keys( $parsed )[0];

		return [
			'name' => $name,
			'id' => $name . '|' . $parsed[ $name ],
		];
	}

	private static function get_stored_pairs(): array {
		$pairs = [];

		foreach ( self::$stored_post_ids as $post_id ) {
			$stored_elements = get_post_meta( $post_id, Document::ELEMENTOR_DATA_META_KEY, true );

			if ( is_string( $stored_elements ) && '' !== $stored_elements ) {
				$stored_elements = json_decode( $stored_elements, true );
			}

			if ( is_array( $stored_elements ) ) {
				$pairs = self::collect_elements_pairs( $stored_elements, $pairs );
			}
		}

		return $pairs;
	}

	private static function collect_elements_pairs( array $elements, array $pairs ): array {
		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			if ( isset( $element['id'], $element['settings'] ) && is_array( $element['settings'] ) ) {
				$element_pairs = self::collect_settings_pairs( $element['settings'], $pairs[ $element['id'] ] ?? [] );

				if ( $element_pairs ) {
					$pairs[ $element['id'] ] = $element_pairs;
				}
			}

			if ( isset( $element['elements'] ) && is_array( $element['elements'] ) ) {
				$pairs = self::collect_elements_pairs( $element['elements'], $pairs );
			}
		}

		return $pairs;
	}

	private static function collect_settings_pairs( array $settings, array $element_pairs ): array {
		foreach ( $settings as $key => $value ) {
			if ( self::SETTING_KEY === $key && is_string( $value ) ) {
				foreach ( explode( self::DELIMITER, $value ) as $attribute ) {
					$pair = self::parse_pair( $attribute );

					if ( $pair ) {
						$element_pairs[ $pair['id'] ] = true;
					}
				}

				continue;
			}

			if ( is_array( $value ) ) {
				$element_pairs = self::collect_settings_pairs( $value, $element_pairs );
			}
		}

		return $element_pairs;
	}
}
