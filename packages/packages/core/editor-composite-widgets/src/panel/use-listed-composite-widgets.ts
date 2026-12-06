import { __createSelector as createSelector, __useSelector as useSelector } from '@elementor/store';

import { selectDefinitions } from '../store/store';
import { type CompositeWidgetDefinition } from '../types';

// Built-in (code) widgets are listed with the regular widgets. Non-insertable site widgets stay listed so an expired license shows them disabled.
const isListedInPanel = ( definition: CompositeWidgetDefinition ) =>
	definition.source === 'site' && ! definition.archived;

const selectListedCompositeWidgets = createSelector( selectDefinitions, ( definitions ) =>
	Object.values( definitions ).filter( isListedInPanel )
);

export function useListedCompositeWidgets(): CompositeWidgetDefinition[] {
	return useSelector( selectListedCompositeWidgets );
}
