import { type CompositeWidgetDefinition } from '../types';
import { getActivePresetValues } from './preset-values';
import { getPartClassName, getPresetOptionClassName } from './widget-style-class-names';

type WidgetValues = Record< string, unknown >;

type PartClasses = Record< string, string[] >;

/**
 * Each part's widget style classes: its default, then each active preset option that styles it.
 * Same result as the PHP `Part_Classes::get()`.
 * @param definition
 * @param values
 */
export function getPartClasses( definition: CompositeWidgetDefinition, values: WidgetValues | undefined ): PartClasses {
	const classes: PartClasses = {};
	const addClass = ( part: string, className: string ) => {
		classes[ part ] = [ ...( classes[ part ] ?? [] ), className ];
	};

	Object.keys( definition.style?.defaults ?? {} ).forEach( ( part ) => {
		addClass( part, getPartClassName( definition.id, part ) );
	} );

	const active = getActivePresetValues( definition, values );

	( definition.style?.appearance ?? [] ).forEach( ( preset ) => {
		const option = preset.options.find( ( { id } ) => id === active[ preset.id ] );

		Object.keys( option?.styles ?? {} ).forEach( ( part ) => {
			addClass(
				part,
				getPresetOptionClassName( {
					widgetId: definition.id,
					part,
					presetId: preset.id,
					optionId: option?.id ?? '',
				} )
			);
		} );
	} );

	return classes;
}
