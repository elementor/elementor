<?php

namespace Elementor\Modules\Mcp\Abilities;

use Elementor\Modules\Mcp\Abilities\Utils\Prompt_Loader;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Menu_Guide_Section_Ability extends Abstract_Ability {
	const URI_PREFIX = 'elementor://tools/menu-guide/';
	const FILE_PREFIX = 'menu-guide/';

	const SECTIONS = [
		'errors/menu_structure_element_removed',
		'errors/menu_structure_operation_skipped',
		'errors/menu_submenu_refused',
		'errors/menu_submenu_layers_added',
		'errors/menu_submenu_layers_removed',
		'errors/menu_toggle_icon_added',
		'errors/menu_structure_reordered',
		'errors/menu_item_state_not_supported',
		'errors/menu_item_empty',
		'settings/collapse-breakpoint',
		'settings/collapsed-submenus',
		'settings/open-submenus-on',
	];

	private string $section;

	public function __construct( string $section ) {
		$this->section = $section;
	}

	public static function all(): array {
		return array_map( fn( string $section ) => new self( $section ), self::SECTIONS );
	}

	public static function uri_for( string $section ): string {
		return self::URI_PREFIX . $section;
	}

	protected function get_ability_id(): string {
		return 'elementor/menu-guide-' . str_replace( [ '/', '_' ], '-', $this->section );
	}

	protected function get_definition(): Ability_Definition {
		$description = sprintf(
			/* translators: %s: menu guide section path. */
			__( 'Menu guide section %s. Read it when a menu call returns this code or setting.', 'elementor' ),
			$this->section
		);

		return new Ability_Definition(
			__( 'Menu Guide Section', 'elementor' ),
			$description,
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type' => 'resource',
					'uri' => self::uri_for( $this->section ),
					'public' => true,
					'mimeType' => 'text/markdown',
					'description' => $description,
				],
			],
			fn() => current_user_can( 'edit_posts' )
		);
	}

	public function is_exposed_on_server(): bool {
		return false;
	}

	public function execute( $input = [] ) {
		return Prompt_Loader::load( self::FILE_PREFIX . $this->section );
	}
}
