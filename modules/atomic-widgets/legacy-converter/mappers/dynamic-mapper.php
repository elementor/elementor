<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Tags_Module;
use Elementor\Modules\AtomicWidgets\Parsers\Props_Parser;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Theme widgets that are a Heading or an Image showing site or post data (Post Title, Site Logo, Featured
 * Image…). They have the base widget's controls and CSS, so the base mapper converts them; the text or the image
 * source is then bound to the matching dynamic tag.
 */
class Dynamic_Mapper implements Element_Mapper {
	const TEXT = 'text';
	const IMAGE = 'image';

	private string $legacy_type;
	private Element_Mapper $base;
	private string $tag;
	private string $kind;
	private array $placeholder_settings;

	public function __construct( string $legacy_type, Element_Mapper $base, string $tag, string $kind, array $placeholder_settings = [] ) {
		$this->legacy_type = $legacy_type;
		$this->base = $base;
		$this->tag = $tag;
		$this->kind = $kind;
		$this->placeholder_settings = $placeholder_settings;
	}

	public static function text( string $legacy_type, string $tag, array $placeholder_settings = [] ): self {
		return new self( $legacy_type, new Heading_Mapper(), $tag, self::TEXT, $placeholder_settings + [ 'title' => $tag ] );
	}

	public static function image( string $legacy_type, string $tag ): self {
		return new self( $legacy_type, new Image_Mapper(), $tag, self::IMAGE, [
			'image' => [
				'id' => '',
				'url' => \Elementor\Utils::get_placeholder_image_src(),
			],
		] );
	}

	public function get_legacy_type(): string {
		return $this->legacy_type;
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		$dynamic = self::tag( $this->tag, $context );

		if ( null === $dynamic ) {
			return null;
		}

		$this->dynamic = $dynamic;

		// The base mapper needs a static value to build the element; the dynamic tag replaces it.
		$node['settings'] = array_merge( $node['settings'] ?? [], $this->placeholder_settings );
		$nodes = $this->base->map( $node, $children, $context );

		if ( null === $nodes ) {
			return null;
		}

		$bound = array_map( fn( $each ) => $this->bind( $each ), $nodes );

		if ( ! self::is_valid( $bound ) ) {
			$context->note( sprintf( 'The "%s" dynamic tag could not be connected', $this->tag ) );
			return null;
		}

		return $bound;
	}

	private array $dynamic = [];

	/**
	 * The dynamic value for an atomic prop, bound to the tag with its default settings; null (with a note) when
	 * the site has no such tag.
	 */
	public static function tag( string $name, Conversion_Context $context ): ?array {
		$tag = Dynamic_Tags_Module::instance()->registry->get_tag( $name );

		if ( ! $tag ) {
			$context->note( sprintf( 'The "%s" dynamic tag is not available', $name ) );
			return null;
		}

		return [
			'$$type' => 'dynamic',
			'value' => [
				'name' => $name,
				'group' => (string) ( $tag['group'] ?? '' ),
				'settings' => self::default_settings( $tag['props_schema'] ?? [] ),
			],
		];
	}

	private static function default_settings( array $schema ): array {
		$settings = [];

		foreach ( $schema as $key => $prop_type ) {
			$default = $prop_type->get_default();

			if ( null !== $default ) {
				$settings[ $key ] = $default;
			}
		}

		return $settings;
	}

	/**
	 * The same check the document runs on save, for every node the dynamic value went into.
	 */
	/**
	 * Whether every node's settings still parse against its schema, as the document checks on save: a bound
	 * dynamic value is not resolved by `make_node()`.
	 */
	public static function is_valid( array $nodes ): bool {
		foreach ( $nodes as $node ) {
			$type = $node['widgetType'] ?? $node['elType'];
			$class = Conversion_Context::is_element_type( $type )
				? Plugin::$instance->elements_manager->get_element_types( $type )
				: Plugin::$instance->widgets_manager->get_widget_types( $type );

			if ( $class && ! Props_Parser::make( $class::get_props_schema() )->parse( $node['settings'] ?? [] )->is_valid() ) {
				return false;
			}

			if ( ! self::is_valid( $node['elements'] ?? [] ) ) {
				return false;
			}
		}

		return true;
	}

	private function bind( array $node ): array {
		$dynamic = $this->dynamic;

		$type = $node['widgetType'] ?? '';

		if ( self::TEXT === $this->kind && 'e-heading' === $type ) {
			$node['settings']['title'] = $dynamic;
		} elseif ( self::TEXT === $this->kind && 'e-paragraph' === $type ) {
			$node['settings']['paragraph'] = $dynamic;
		} elseif ( self::IMAGE === $this->kind && 'e-image' === $type && isset( $node['settings']['image']['value'] ) ) {
			$node['settings']['image']['value']['src'] = $dynamic;
		}

		$node['elements'] = array_map( fn( $child ) => $this->bind( $child ), $node['elements'] ?? [] );

		return $node;
	}
}
