import { type CompositeWidgetDefinition, type CompositeWidgetPresetValues } from '../types';

export const PRESETS_VALUES_KEY = 'presets';

type WidgetValues = Record< string, unknown >;

export function getDefaultPresetValues(
	definition: Pick< CompositeWidgetDefinition, 'style' >
): CompositeWidgetPresetValues {
	return Object.fromEntries(
		( definition.style?.appearance ?? [] ).map( ( preset ) => [ preset.id, preset.default ] )
	);
}

export function getStoredPresetValues( values: WidgetValues | undefined ): CompositeWidgetPresetValues {
	const stored = values?.[ PRESETS_VALUES_KEY ];

	return isStringRecord( stored ) ? stored : {};
}

export function getActivePresetValues(
	definition: Pick< CompositeWidgetDefinition, 'style' >,
	values: WidgetValues | undefined
): CompositeWidgetPresetValues {
	const stored = getStoredPresetValues( values );

	return Object.fromEntries(
		( definition.style?.appearance ?? [] ).map( ( preset ) => {
			const storedOption = stored[ preset.id ];
			const isKnownOption = preset.options.some( ( option ) => option.id === storedOption );

			return [ preset.id, isKnownOption ? storedOption : preset.default ];
		} )
	);
}

function isStringRecord( value: unknown ): value is CompositeWidgetPresetValues {
	return (
		!! value &&
		typeof value === 'object' &&
		! Array.isArray( value ) &&
		Object.values( value ).every( ( entry ) => typeof entry === 'string' )
	);
}
