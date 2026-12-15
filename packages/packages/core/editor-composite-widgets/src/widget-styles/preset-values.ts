import { type CompositeWidgetDefinition, type CompositeWidgetPreset, type CompositeWidgetPresetValues } from '../types';
import { getStylePresets } from './style-sections';

export const PRESETS_VALUES_KEY = 'presets';

export type WidgetValues = Record< string, unknown >;

type StoredPresetValues = Record< string, unknown >;

export function getDefaultPresetValues(
	definition: Pick< CompositeWidgetDefinition, 'style' >
): CompositeWidgetPresetValues {
	return Object.fromEntries( getStylePresets( definition ).map( ( preset ) => [ preset.id, preset.default ] ) );
}

export function getStoredPresetValues( values: WidgetValues | undefined ): StoredPresetValues {
	const stored = values?.[ PRESETS_VALUES_KEY ];

	return stored && typeof stored === 'object' ? ( stored as StoredPresetValues ) : {};
}

export function getActivePresetOptionId( preset: CompositeWidgetPreset, values: WidgetValues | undefined ): string {
	const storedOption = getStoredPresetValues( values )[ preset.id ];
	const isKnownOption = preset.options.some( ( option ) => option.id === storedOption );

	return isKnownOption ? ( storedOption as string ) : preset.default;
}

export function getActivePresetValues(
	definition: Pick< CompositeWidgetDefinition, 'style' >,
	values: WidgetValues | undefined
): CompositeWidgetPresetValues {
	return Object.fromEntries(
		getStylePresets( definition ).map( ( preset ) => [ preset.id, getActivePresetOptionId( preset, values ) ] )
	);
}

export function withPresetValue( values: WidgetValues | undefined, presetId: string, optionId: string ): WidgetValues {
	return {
		...values,
		[ PRESETS_VALUES_KEY ]: { ...getStoredPresetValues( values ), [ presetId ]: optionId },
	};
}
