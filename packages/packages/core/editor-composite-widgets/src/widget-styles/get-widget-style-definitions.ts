import { type StyleDefinition } from '@elementor/editor-styles';

import { type CompositeWidgetDefinition, type CompositeWidgetPartStyle } from '../types';
import { getPartClassName, getPresetOptionClassName } from './widget-style-class-names';

const LABEL_SEPARATOR = ' · ';

/**
 * Same styles and order as the PHP `Widget_Style_Definitions::build()`: part defaults first, then preset options.
 * @param definition
 */
export function getWidgetStyleDefinitions( definition: CompositeWidgetDefinition ): StyleDefinition[] {
	const defaults = Object.entries( definition.style?.defaults ?? {} ).map( ( [ part, style ] ) =>
		toStyleDefinition( getPartClassName( definition.id, part ), definition.title, style )
	);

	const options = ( definition.style?.appearance ?? [] ).flatMap( ( preset ) =>
		preset.options.flatMap( ( option ) =>
			Object.entries( option.styles ).map( ( [ part, style ] ) =>
				toStyleDefinition(
					getPresetOptionClassName( {
						widgetId: definition.id,
						part,
						presetId: preset.id,
						optionId: option.id,
					} ),
					[ definition.title, option.label ].join( LABEL_SEPARATOR ),
					style
				)
			)
		)
	);

	return [ ...defaults, ...options ];
}

function toStyleDefinition( id: string, label: string, style: CompositeWidgetPartStyle ): StyleDefinition {
	return {
		id,
		type: 'class',
		label,
		variants: style.variants,
	};
}
