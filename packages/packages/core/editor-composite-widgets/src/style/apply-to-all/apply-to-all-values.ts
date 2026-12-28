import { type ElementID } from '@elementor/editor-elements';

import { type WidgetValues } from '../../widget-styles/preset-values';

export const APPLY_TO_ALL_OFF_KEY = 'apply_to_all_off';

export function getApplyToAllOffIds( values: WidgetValues | undefined ): ElementID[] {
	const stored = values?.[ APPLY_TO_ALL_OFF_KEY ];

	return Array.isArray( stored ) ? stored : [];
}

export function withApplyToAllOffIds( values: WidgetValues | undefined, offIds: ElementID[] ): WidgetValues {
	const { [ APPLY_TO_ALL_OFF_KEY ]: _previous, ...rest } = values ?? {};

	return offIds.length ? { ...rest, [ APPLY_TO_ALL_OFF_KEY ]: offIds } : rest;
}
