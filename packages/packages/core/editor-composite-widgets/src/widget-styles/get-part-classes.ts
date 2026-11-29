import { type CompositeWidgetDefinition } from '../types';
import { getActivePresetValues, type WidgetValues } from './preset-values';

type PartClasses = Record< string, string[] >;

/**
 * Each part's widget style classes: its default, then each active preset option that styles it.
 * Same result as the PHP `Part_Classes::get()`, from the class map the server sends.
 * @param definition
 * @param values
 */
export function getPartClasses( definition: CompositeWidgetDefinition, values: WidgetValues | undefined ): PartClasses {
	const classMap = definition.widget_styles?.classes;
	const classes: PartClasses = {};
	const addClasses = ( classNames: Record< string, string > | undefined ) => {
		Object.entries( classNames ?? {} ).forEach( ( [ part, className ] ) => {
			classes[ part ] = [ ...( classes[ part ] ?? [] ), className ];
		} );
	};

	addClasses( classMap?.defaults );

	Object.entries( getActivePresetValues( definition, values ) ).forEach( ( [ presetId, optionId ] ) => {
		addClasses( classMap?.presets[ presetId ]?.[ optionId ] );
	} );

	return classes;
}
