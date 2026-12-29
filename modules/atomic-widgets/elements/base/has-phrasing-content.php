<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * For containers that use Has_Element_Template: renders the container as `span` inside a heading,
 * paragraph, inline or button container, and passes that context on to its own children.
 *
 * Use it with `Has_Phrasing_Content::build_template_context insteadof Has_Element_Template;`.
 *
 * @see Phrasing_Content
 */
trait Has_Phrasing_Content {
	/**
	 * The tag this container renders with, worked out before its own context is pushed,
	 * so it reads only its ancestors' context.
	 *
	 * @var string|null
	 */
	private ?string $phrasing_rendered_tag = null;

	protected function define_render_context(): array {
		$settings = $this->get_atomic_settings();
		$tag = static::get_computed_html_tag( $settings );

		$this->phrasing_rendered_tag = Phrasing_Content::resolve_child_tag( $tag );

		return Phrasing_Content::define_context(
			$this->phrasing_rendered_tag,
			Html_Tag_Computer::settings_have_active_link( $settings )
		);
	}

	protected function build_template_context(): array {
		$context = $this->build_base_template_context();

		if ( null !== $this->phrasing_rendered_tag ) {
			$context['tag'] = $this->phrasing_rendered_tag;
		}

		return $context;
	}
}
