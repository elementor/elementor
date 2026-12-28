import { type ElementID, getContainer } from '@elementor/editor-elements';

import { getInitialStateClasses, getInitialStateOwnerId } from './get-initial-state-classes';

const renderedClasses = new Map< ElementID, string >();

export function resolveInitialStateClasses( elementId: ElementID ): string[] {
	if ( ! getInitialStateOwnerId( elementId ) ) {
		return [];
	}

	const classes = getInitialStateClasses( elementId );

	renderedClasses.set( elementId, toKey( classes ) );

	return classes;
}

// Changing the list of items can move the initial state to an item that nothing else renders again.
export function refreshInitialStates() {
	const changedRootIds = new Set< ElementID >();

	renderedClasses.forEach( ( rendered, elementId ) => {
		const rootId = getInitialStateOwnerId( elementId );

		if ( ! rootId ) {
			renderedClasses.delete( elementId );

			return;
		}

		const current = toKey( getInitialStateClasses( elementId ) );

		if ( current !== rendered ) {
			// Recorded before the render: a canvas that fails to render must not be asked again on every event.
			renderedClasses.set( elementId, current );
			changedRootIds.add( rootId );
		}
	} );

	changedRootIds.forEach( ( rootId ) => getContainer( rootId )?.view?.render?.() );
}

const toKey = ( classes: string[] ) => classes.join( ' ' );
