import { __createSelector as createSelector, __useSelector as useSelector } from '@elementor/store';

import { selectSiteDefinitions } from '../store/store';
import { type CompositeWidgetDefinition } from '../types';

// Built-in (code) widgets are listed with the regular widgets. Non-insertable site widgets stay listed so an expired license shows them disabled.
// In-progress site widgets are built through MCP only, so they get no tile until they're published.
const isListedInPanel = ( definition: CompositeWidgetDefinition ) =>
	! definition.archived && definition.stage !== 'in_progress';

const selectListedCompositeWidgets = createSelector( selectSiteDefinitions, ( definitions ) =>
	Object.values( definitions ).filter( isListedInPanel )
);

export function useListedCompositeWidgets(): CompositeWidgetDefinition[] {
	return useSelector( selectListedCompositeWidgets );
}
