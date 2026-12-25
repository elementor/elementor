<?php

namespace Elementor\Modules\Mcp\Abilities;

use Elementor\Modules\Mcp\Abilities\Utils\Prompt_Loader;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Menu_Guide_Ability extends Abstract_Ability {
	const URI = 'elementor://tools/menu-guide';

	protected function get_ability_id(): string {
		return 'elementor/menu-guide';
	}

	protected function get_definition(): Ability_Definition {
		$description = __( 'Guide for building navigation menus with e-menu: structure, required parts, submenus, collapsed layout and error recovery. Read it before building any menu.', 'elementor' );

		return new Ability_Definition(
			__( 'Menu Guide', 'elementor' ),
			$description,
			'elementor',
			[ 'type' => 'string' ],
			[
				'mcp' => [
					'type' => 'resource',
					'uri' => self::URI,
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
		return Prompt_Loader::load( 'menu-guide' );
	}
}
