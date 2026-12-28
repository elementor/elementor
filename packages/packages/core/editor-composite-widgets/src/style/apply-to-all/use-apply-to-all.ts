import { ELEMENT_WIDGET_MARKER_CHANGE_EVENT, type ElementID } from '@elementor/editor-elements';
import { windowEvent } from '@elementor/editor-v1-adapters';

import { PART_STRUCTURE_EVENTS } from '../../general/part-structure-events';
import { useThrottledListenTo } from '../../hooks/use-throttled-listen-to';
import { type ApplyToAllState, getApplyToAllState } from './repeated-part';

const APPLY_TO_ALL_EVENTS = [ ...PART_STRUCTURE_EVENTS, windowEvent( ELEMENT_WIDGET_MARKER_CHANGE_EVENT ) ];

export function useApplyToAll( elementId: ElementID ): ApplyToAllState | null {
	return useThrottledListenTo( APPLY_TO_ALL_EVENTS, () => getApplyToAllState( elementId ), [ elementId ], {
		isEqual: isSameState,
	} );
}

function isSameState( previous: ApplyToAllState | null, next: ApplyToAllState | null ): boolean {
	return JSON.stringify( previous ) === JSON.stringify( next );
}
