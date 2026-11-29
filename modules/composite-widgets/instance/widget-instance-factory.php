<?php

namespace Elementor\Modules\CompositeWidgets\Instance;

use Elementor\Core\Utils\Document\Document_Mutator;
use Elementor\Modules\AtomicWidgets\Elements\Base\Widget_Markers;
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

	public function create( array $definition ): array {
		$root = $this->mutator->regenerate_ids( $definition['template'] );

		$root[ Widget_Markers::WIDGET_KEY ] = $this->build_widget_marker( $definition );

		foreach ( array_keys( $root['elements'] ?? [] ) as $index ) {
			Template_Parts::walk( $root['elements'][ $index ], function ( array &$element ) {
				$element[ self::LOCKED_KEY ] = true;
			} );
		}

		return $root;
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
