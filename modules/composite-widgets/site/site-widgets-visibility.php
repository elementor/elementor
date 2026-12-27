<?php

namespace Elementor\Modules\CompositeWidgets\Site;

use Elementor\Element_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy of a site widget whose definition no provider registered is skipped at render, the same way Pro's
 * display conditions hide an element: the copy stays in the page data, and neither it nor its children are
 * rendered. Once the provider is back, the copy renders again.
 */
class Site_Widgets_Visibility {
	/** @var callable(): array<string, array> Definitions by id. */
	private $get_definitions;

	/** @var string[] */
	private array $hidden_element_ids = [];

	public function __construct( callable $get_definitions ) {
		$this->get_definitions = $get_definitions;
	}

	public function register_hooks(): void {
		add_action( 'elementor/frontend/before_render', fn ( $element ) => $this->before_render( $element ) );
		add_action( 'elementor/frontend/after_render', fn ( $element ) => $this->after_render( $element ) );
	}

	private function before_render( Element_Base $element ): void {
		if ( ! $this->should_hide( $element ) ) {
			return;
		}

		add_filter( 'elementor/element/get_child_type', '__return_false' );
		add_filter( $this->get_should_render_hook( $element ), '__return_false' );

		$this->hidden_element_ids[] = $element->get_id();
	}

	private function after_render( Element_Base $element ): void {
		$index = array_search( $element->get_id(), $this->hidden_element_ids, true );

		if ( false === $index ) {
			return;
		}

		remove_filter( 'elementor/element/get_child_type', '__return_false' );
		remove_filter( $this->get_should_render_hook( $element ), '__return_false' );

		unset( $this->hidden_element_ids[ $index ] );
	}

	/**
	 * Most elements aren't site widget roots, so the definitions are read only for one.
	 */
	private function should_hide( Element_Base $element ): bool {
		$data = $element->get_data();

		return Site_Widget_Instances::is_site_widget_root( $data )
			&& Site_Widget_Instances::is_unavailable( $data, ( $this->get_definitions )() );
	}

	private function get_should_render_hook( Element_Base $element ): string {
		return 'elementor/frontend/' . $element->get_type() . '/should_render';
	}
}
