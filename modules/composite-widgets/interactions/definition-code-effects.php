<?php

namespace Elementor\Modules\CompositeWidgets\Interactions;

use Closure;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Template_Interactions;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\Interactions\Module as Interactions_Module;
use Elementor\Modules\Interactions\Validators\Code_Effect_Value;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * A copy inserted from the panel carries its widget's default code effects, which its page has never stored.
 * The code of a registered definition is trusted (plugin code, or a site widget saved by a user allowed to write
 * code), so a page save keeps a copy's code effect when its code matches one of its widget's.
 */
class Definition_Code_Effects {
	/** @var Closure(): ?Widgets_Definitions_Registry */
	private Closure $get_registry;

	public function __construct( Closure $get_registry ) {
		$this->get_registry = $get_registry;
	}

	public function register_hooks(): void {
		add_filter( Interactions_Module::TRUSTED_CODE_EFFECTS_FILTER, [ $this, 'add_to' ], 10, 2 );
	}

	/**
	 * Keys are the widget id and the item's position. A page interaction_id is client-supplied and may equal a key,
	 * which selects that trusted item directly. That is safe because the merge keeps the trusted code and takes only
	 * the editable values from the page.
	 */
	public function add_to( $trusted, $data ): array {
		$trusted = is_array( $trusted ) ? $trusted : [];
		$widget_ids = $this->collect_widget_ids( is_array( $data['elements'] ?? null ) ? $data['elements'] : [] );
		$registry = empty( $widget_ids ) ? null : ( $this->get_registry )();

		if ( ! $registry ) {
			return $trusted;
		}

		foreach ( array_unique( $widget_ids ) as $widget_id ) {
			$definition = $registry->get( $widget_id );

			foreach ( $definition ? $this->get_code_effect_items( $definition ) : [] as $index => $item ) {
				$trusted[ "{$widget_id}#{$index}" ] = $item;
			}
		}

		return $trusted;
	}

	/**
	 * @return string[]
	 */
	private function collect_widget_ids( array $elements ): array {
		$ids = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			$widget_id = $element[ Widget_Markers::WIDGET_KEY ]['id'] ?? null;

			if ( is_string( $widget_id ) ) {
				$ids[] = $widget_id;
			}

			$ids = array_merge( $ids, $this->collect_widget_ids( is_array( $element['elements'] ?? null ) ? $element['elements'] : [] ) );
		}

		return $ids;
	}

	private function get_code_effect_items( array $definition ): array {
		return array_values( array_filter(
			Template_Interactions::make()->collect_items( $definition ),
			fn ( $item ) => is_array( $item['value']['animation']['value'] ?? null ) && Code_Effect_Value::is_effect( $item['value']['animation']['value'] )
		) );
	}
}
