<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

use Elementor\Modules\AtomicWidgets\Elements\TemplateRenderer\Template_Renderer;
use Elementor\Utils;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Trait for nested elements that render using Twig templates.
 * Provides Twig-based rendering with children support for nested elements.
 *
 * @mixin Has_Atomic_Base
 * @mixin Atomic_Element_Base
 */
trait Has_Element_Template {

	private static function get_macros_template_key(): string {
		return 'elementor/macros';
	}

	protected function transform_link_for_render( array $parsed ): array {
		return $parsed;
	}

	public function get_initial_config() {
		$config = parent::get_initial_config();

		$config['support_nesting'] = true;
		$config['twig_main_template'] = $this->get_main_template();
		$config['twig_templates'] = $this->get_templates_contents();
		$config['base_styles_dictionary'] = $this->get_base_styles_dictionary();

		$extra_context = $this->get_template_extra_context();

		if ( ! empty( $extra_context ) ) {
			$config['template_context'] = $extra_context;
		}

		return $config;
	}

	/**
	 * Static, element-level values exposed to the Twig template on both the frontend and the editor canvas.
	 * Must not depend on element settings, since the editor receives it once per page load.
	 * Values are sent to every user who can open the editor: only return data that is already public
	 * in the rendered frontend, never server-side secrets.
	 * Core context keys (id, settings, type, ...) take precedence over these.
	 */
	protected function get_template_extra_context(): array {
		return [];
	}

	protected function get_shared_templates(): array {
		return [
			self::get_macros_template_key() => __DIR__ . '/_macros.html.twig',
		];
	}

	protected function get_templates_contents() {
		return array_map(
			fn ( $path ) => Utils::file_get_contents( $path ),
			array_merge( $this->get_shared_templates(), $this->get_templates() )
		);
	}

	protected function render() {
		try {
			$renderer = Template_Renderer::instance();

			$all_templates = array_merge( $this->get_shared_templates(), $this->get_templates() );

			foreach ( $all_templates as $name => $path ) {
				if ( $renderer->is_registered( $name ) ) {
					continue;
				}

				$renderer->register( $name, $path );
			}

			$context = $this->build_template_context();
			$children_html = $this->render_children_to_html();
			$context = $this->downgrade_conflicting_anchor_context( $context, $children_html );
			$template_html = $renderer->render( $this->get_main_template(), $context );
			$output = str_replace( $this->get_children_placeholder(), $children_html, $template_html );

			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			echo $output;
		} catch ( \Exception $e ) {
			if ( Utils::is_elementor_debug() ) {
				throw $e;
			}
		}
	}

	protected function render_children_to_html(): string {
		$html = '';

		foreach ( $this->get_children() as $child ) {
			ob_start();
			$child->print_element();
			$html .= ob_get_clean();
		}

		return $html;
	}

	protected function get_children_placeholder(): string {
		return '<!-- elementor-children-placeholder -->';
	}

	protected function build_base_template_context(): array {
		$settings = $this->get_atomic_settings();

		return array_merge( $this->get_template_extra_context(), [
			'id' => $this->get_id(),
			'interaction_id' => $this->get_interaction_id(),
			'type' => $this->get_name(),
			'settings' => $settings,
			'tag' => static::get_computed_html_tag( $settings ),
			'base_styles' => $this->get_base_styles_dictionary(),
			'children_placeholder' => $this->get_children_placeholder(),
		] );
	}

	public function before_render() {
		// Intentionally empty - Twig template handles full rendering
	}

	public function after_render() {
		// Intentionally empty - Twig template handles full rendering
	}

	public function print_content() {
		$defined_context = $this->define_render_context();

		if ( empty( $defined_context ) ) {
			return $this->render();
		}

		$this->set_render_context( $defined_context );

		$this->render();

		$this->clear_render_context( $defined_context );
	}

	protected function get_main_template(): string {
		$templates = $this->get_templates();

		foreach ( $templates as $key => $path ) {
			return $key;
		}

		return '';
	}

	abstract protected function get_templates(): array;

	protected function build_template_context(): array {
		return $this->build_base_template_context();
	}

	private function downgrade_conflicting_anchor_context( array $context, string $children_html ): array {
		if ( 'a' !== strtolower( trim( (string) ( $context['tag'] ?? '' ) ) ) ) {
			return $context;
		}

		if ( ! $this->children_html_contains_link_or_menu( $children_html ) ) {
			return $context;
		}

		$settings = is_array( $context['settings'] ?? null ) ? $context['settings'] : [];
		unset( $settings['link'] );

		if ( isset( $settings['tag'] ) && is_string( $settings['tag'] ) && 'a' === strtolower( trim( $settings['tag'] ) ) ) {
			unset( $settings['tag'] );
		}

		$context['settings'] = $settings;
		$context['tag'] = static::get_computed_html_tag( $settings );

		return $context;
	}

	private function children_html_contains_link_or_menu( string $html ): bool {
		if ( '' === $html ) {
			return false;
		}

		return 1 === preg_match( '/<a(?:\s|>|\/)|data-element_type=["\']e-menu["\']|\bdata-action-link\b/i', $html );
	}
}
