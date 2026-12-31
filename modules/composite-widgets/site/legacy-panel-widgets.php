<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Elements_Manager;
use Elementor\Modules\CompositeWidgets\Definitions\Widget_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Module;
use Elementor\Modules\EditorExperience\Module as Editor_Experience_Module;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Composite widgets are not registered widget types, so the legacy elements panel gets them as plain
 * items: saved site widgets under their own category, built-in ones under their definition's category.
 * A drop carries `compositeWidgetId`, which the editor expands into the widget template.
 */
class Legacy_Panel_Widgets {
	const CATEGORY = Elements_Manager::CATEGORY_ATOMIC_WIDGETS;
	const SETTINGS_KEY = 'compositeWidgetsPanelItems';
	const ICON = 'eicon-composite-widgets';
	const PROMOTION_URL = 'https://go.elementor.com/go-pro-saved-widgets/';

	public function register_hooks(): void {
		add_action( 'elementor/elements/categories_registered', fn ( Elements_Manager $elements_manager ) => $this->register_category( $elements_manager ) );
	}

	/**
	 * @param array<string, array> $editor_definitions
	 * @param string[]             $favorite_ids Saved widget ids the user marked as favorites.
	 */
	public static function build_items( array $editor_definitions, array $favorite_ids = [] ): array {
		$listed = array_filter( $editor_definitions, fn ( array $definition ) => self::is_listed( $definition ) );

		return array_values( array_map( fn ( array $definition ) => self::build_item( $definition, $favorite_ids ), $listed ) );
	}

	/**
	 * Without Pro the category stays visible with an upgrade link: there are no saved widgets to list.
	 */
	public static function get_category(): array {
		$category = [
			'title' => esc_html__( 'Atomic widgets', 'elementor' ),
		];

		if ( Utils::has_pro() ) {
			$category['hideIfEmpty'] = true;

			return $category;
		}

		$category['hideIfEmpty'] = false;
		$category['promotion'] = [
			'url' => esc_url( self::PROMOTION_URL ),
		];

		return $category;
	}

	/**
	 * The atomic panel lists saved widgets itself, so the legacy category and favorites items would duplicate them.
	 */
	public static function is_enabled(): bool {
		return ! Editor_Experience_Module::is_active();
	}

	private function register_category( Elements_Manager $elements_manager ): void {
		if ( ! self::is_enabled() ) {
			return;
		}

		$elements_manager->add_category( self::CATEGORY, array_merge( self::get_category(), [ 'isAddedCategory' => false ] ) );
	}

	/**
	 * In-progress widgets are built and changed through MCP only, so they get no tile until they're published.
	 */
	private static function is_listed( array $definition ): bool {
		return empty( $definition[ Widgets_Definitions_Registry::ARCHIVED_KEY ] )
			&& Widgets_Definitions_Registry::STAGE_IN_PROGRESS !== Widgets_Definitions_Registry::get_stage( $definition );
	}

	private static function is_site_widget( array $definition ): bool {
		return Widget_Definition::SOURCE_SITE === ( $definition['source'] ?? null );
	}

	/**
	 * Built-in widgets sit with the atomic elements they are made of; only saved site widgets can be favorited.
	 */
	private static function build_item( array $definition, array $favorite_ids ): array {
		$el_type = $definition['template']['elType'];
		$is_site_widget = self::is_site_widget( $definition );
		$categories = [ $is_site_widget ? self::CATEGORY : ( $definition['category'] ?? Elements_Manager::CATEGORY_ATOMIC_ELEMENTS ) ];

		if ( $is_site_widget && in_array( $definition['id'], $favorite_ids, true ) ) {
			$categories[] = Elements_Manager::CATEGORY_FAVORITES;
		}

		return [
			'name' => $definition['id'],
			'title' => $definition['title'],
			'icon' => $is_site_widget ? self::ICON : ( $definition['icon'] ?? self::ICON ),
			'categories' => $categories,
			'elType' => $el_type,
			'custom' => [
				'originalWidget' => $el_type,
				'compositeWidgetId' => $definition['id'],
			],
			'disabled' => empty( $definition['insertable'] ),
			'new_until_version' => $definition[ Module::EDITOR_NEW_UNTIL_VERSION_KEY ] ?? '',
		];
	}
}
