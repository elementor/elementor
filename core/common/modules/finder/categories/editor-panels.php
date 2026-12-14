<?php

namespace Elementor\Core\Common\Modules\Finder\Categories;

use Elementor\Core\Common\Modules\Finder\Base_Category;
use Elementor\Modules\EditorExperience\Module as EditorExperienceModule;
use Elementor\Modules\SiteNavigation\Module as SiteNavigationModule;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Editor_Panels extends Base_Category {

	const OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

	public function get_title() {
		return esc_html__( 'Panels', 'elementor' );
	}

	public function get_id() {
		return 'editor-panels';
	}

	public function get_category_items( array $options = [] ) {
		if ( ! Plugin::$instance->editor->is_edit_mode() ) {
			return [];
		}

		return array_merge( $this->get_editor_experience_items(), $this->get_site_content_items() );
	}

	private function get_editor_experience_items(): array {
		if ( ! EditorExperienceModule::is_active() ) {
			return [];
		}

		return [
			'atomic-panel' => $this->get_panel_item( 'atomic', esc_html__( 'Atomic Panel', 'elementor' ), 'atom', [ 'elements', 'widgets', 'atomic', 'v4' ] ),
			'classic-panel' => $this->get_panel_item( 'classic', esc_html__( 'Classic Panel', 'elementor' ), 'apps', [ 'elements', 'widgets', 'classic', 'legacy' ] ),
			'my-widgets' => $this->get_panel_item( 'my-widgets', esc_html__( 'My Widgets', 'elementor' ), 'widgets', [ 'widgets', 'my', 'composite', 'elements' ] ),
			'design-system' => $this->get_panel_item( 'design-system', esc_html__( 'Design System', 'elementor' ), 'global-colors', [ 'design', 'system', 'variables', 'classes', 'styles' ] ),
			'components' => $this->get_panel_item( 'components', esc_html__( 'Components', 'elementor' ), 'component', [ 'components', 'component' ] ),
		];
	}

	private function get_site_content_items(): array {
		if ( ! $this->is_site_content_panel_available() ) {
			return [];
		}

		return [
			'site-content' => $this->get_panel_item( 'site-content', esc_html__( 'Site Content', 'elementor' ), 'document-file', [ 'pages', 'site', 'content' ] ),
		];
	}

	private function is_site_content_panel_available(): bool {
		return Plugin::$instance->experiments->is_feature_active( SiteNavigationModule::PAGES_PANEL_EXPERIMENT_NAME )
			&& ( current_user_can( 'edit_pages' ) || current_user_can( 'edit_posts' ) );
	}

	private function get_panel_item( string $panel, string $title, string $icon, array $keywords ): array {
		return [
			'title' => $title,
			'icon' => $icon,
			'url' => '#',
			'keywords' => $keywords,
			'event' => [
				'name' => self::OPEN_PANEL_EVENT,
				'detail' => [ 'panel' => $panel ],
			],
		];
	}
}
