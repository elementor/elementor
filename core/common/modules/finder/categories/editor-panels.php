<?php

namespace Elementor\Core\Common\Modules\Finder\Categories;

use Elementor\Core\Common\Modules\Finder\Base_Category;
use Elementor\Modules\EditorExperience\Module as EditorExperienceModule;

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
		$items = [
			'site-content' => $this->get_panel_item( 'site-content', esc_html__( 'Site Content', 'elementor' ), 'document-file', [ 'pages', 'site', 'content' ] ),
		];

		if ( ! EditorExperienceModule::is_active() ) {
			return $items;
		}

		return array_merge( [
			'atomic-panel' => $this->get_panel_item( 'atomic', esc_html__( 'Atomic Panel', 'elementor' ), 'atom', [ 'elements', 'widgets', 'atomic', 'v4' ] ),
			'classic-panel' => $this->get_panel_item( 'classic', esc_html__( 'Classic Panel', 'elementor' ), 'apps', [ 'elements', 'widgets', 'classic', 'legacy' ] ),
			'my-widgets' => $this->get_panel_item( 'my-widgets', esc_html__( 'My Widgets', 'elementor' ), 'widgets', [ 'widgets', 'my', 'composite', 'elements' ] ),
			'design-system' => $this->get_panel_item( 'design-system', esc_html__( 'Design System', 'elementor' ), 'global-colors', [ 'design', 'system', 'variables', 'classes', 'styles' ] ),
			'components' => $this->get_panel_item( 'components', esc_html__( 'Components', 'elementor' ), 'component', [ 'components', 'component' ] ),
		], $items );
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
