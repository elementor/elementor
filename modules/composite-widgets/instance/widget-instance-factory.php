<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\AtomicWidgets\Elements\Base\Structure_Lock;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Template_Rules;
use Elementor\Modules\CompositeWidgets\WidgetStyles\Preset_Values;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * Server-side counterpart of the editor's `prepareWidgetTemplateForInsert`: both must produce the same instance.
 */
class Widget_Instance_Factory {
	const LOCKED_KEY = 'isLocked';

	private Document_Mutator $mutator;

	public function __construct( ?Document_Mutator $mutator = null ) {
		$this->mutator = $mutator ?? Document_Mutator::instance();
	}

	/**
	 * @param array              $definition
	 * @param array<string, int> $item_counts Repeater id => how many items its list starts with: the template's
	 *                                        items first, then copies of the repeater's prototype.
	 */
	public function create( array $definition, array $item_counts = [] ): array {
		$root = Template_Parts::without_removed( Repeater_Item_Count::apply(
			$this->mutator->regenerate_ids( $definition['template'] ),
			$definition,
			$item_counts,
			fn ( array $prototype ) => $this->mutator->regenerate_ids( $prototype )
		) );

		$root[ Widget_Markers::WIDGET_KEY ] = $this->build_widget_marker( $definition );
		$root[ Structure_Lock::KEY ] = true;

		foreach ( array_keys( $root['elements'] ?? [] ) as $index ) {
			$root['elements'][ $index ] = $this->lock_parts( $root['elements'][ $index ] );
		}

		return $root;
	}

	/**
	 * A repeater item for a placed widget, the counterpart of the editor's `prepareRepeaterItemForInsert`.
	 */
	public function create_item( array $prototype ): array {
		return $this->lock_parts( Template_Parts::without_removed( $this->mutator->regenerate_ids( $prototype ) ) );
	}

	private function lock_parts( array $part_root ): array {
		Template_Parts::walk( $part_root, function ( array &$element ) {
			$element[ self::LOCKED_KEY ] = true;

			if ( ! empty( $element[ Widget_Markers::SLOT_KEY ] ) ) {
				unset( $element[ Template_Rules::EDITOR_SETTINGS_KEY ][ Template_Rules::EDITOR_TITLE_KEY ] );
			}
		} );

		return $part_root;
	}

	private function build_widget_marker( array $definition ): array {
		$marker = [
			'id' => $definition['id'],
			'version' => $definition['version'],
		];

		$presets = Preset_Values::get_defaults( $definition );

		if ( ! empty( $presets ) ) {
			$marker[ Preset_Values::VALUES_KEY ] = [ Preset_Values::PRESETS_KEY => $presets ];
		}

		return $marker;
	}
}
