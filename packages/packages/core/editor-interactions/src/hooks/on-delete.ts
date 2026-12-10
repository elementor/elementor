import { type ElementID, getAllDescendants, getElementInteractions, type V1Element } from '@elementor/editor-elements';
import { registerDataHook } from '@elementor/editor-v1-adapters';

import { findListenersOf, getFiredEvents, warnAboutOrphanedListeners } from '../utils/interaction-events';

type DeleteArgs = {
	container?: V1Element;
	containers?: V1Element[];
};

export function initWarnOnDeleteEventEmitters() {
	registerDataHook( 'dependency', 'document/elements/delete', ( args: DeleteArgs ) => {
		const deletedIds = getDeletedElementIds( args );
		const firedEvents = deletedIds.flatMap( ( id ) => getFiredEvents( getElementInteractions( id ) ) );

		warnAboutOrphanedListeners( findListenersOf( firedEvents, deletedIds ) );

		return true;
	} );
}

function getDeletedElementIds( { container, containers }: DeleteArgs ): ElementID[] {
	const roots = containers ?? ( container ? [ container ] : [] );

	return roots.flatMap( ( root ) => getAllDescendants( root ).map( ( element ) => element.id as ElementID ) );
}
