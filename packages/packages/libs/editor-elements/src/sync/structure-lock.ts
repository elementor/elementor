import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { type ElementID } from '../types';
import { getContainer } from './get-container';
import { type V1Element } from './types';

export const STRUCTURE_LOCKED_KEY = 'structure_locked' as const;
export const STRUCTURE_LOCK_CHANGE_EVENT = 'elementor/element/structure-lock-change';

const NAVIGATOR_REFRESH_CHILDREN_EVENT = 'elementor/navigator/refresh-children';

export type StructureLockChangeDetail = {
	elementId: ElementID;
	locked: boolean;
};

export function isContainerStructureLocked( container: Pick< V1Element, 'model' > | null | undefined ): boolean {
	return true === container?.model.get( STRUCTURE_LOCKED_KEY );
}

// Returns the container whose lock the element opens for itself and its descendants, or null when it opens none.
export type StructureLockOpening = ( element: V1Element ) => V1Element | null;

const openings = new Set< StructureLockOpening >();

export function registerStructureLockOpening( opening: StructureLockOpening ) {
	openings.add( opening );

	return () => {
		openings.delete( opening );
	};
}

// The outermost locked ancestor wins: a locked container hides its locked descendants too.
// An opening skips the locks up to the container it opens, so locks further out still apply.
export function findStructureLockOwner( element: V1Element | null | undefined ): V1Element | null {
	let owner: V1Element | null = null;
	let openedContainer = element ? findOpenedContainer( element ) : null;

	for ( let ancestor = element?.parent; ancestor; ancestor = ancestor.parent ) {
		if ( ! openedContainer && isContainerStructureLocked( ancestor ) ) {
			owner = ancestor;
		}

		if ( ancestor === openedContainer ) {
			openedContainer = null;
		}

		openedContainer ??= findOpenedContainer( ancestor );
	}

	return owner;
}

function findOpenedContainer( element: V1Element ): V1Element | null {
	for ( const opening of openings ) {
		const container = opening( element );

		if ( container ) {
			return container;
		}
	}

	return null;
}

export function isInsideStructureLock( element: V1Element | null | undefined ): boolean {
	return null !== findStructureLockOwner( element );
}

export function isInsertionBlockedByStructureLock( target: V1Element | null | undefined ): boolean {
	return isContainerStructureLocked( target ) || null !== findStructureLockOwner( target );
}

// The key isn't a setting, so no settings command announces the change: listeners rely on the event instead.
export const updateElementStructureLocked = ( { elementId, locked }: StructureLockChangeDetail ) => {
	const element = getContainer( elementId );

	if ( ! element ) {
		throw new Error( `Element with id ${ elementId } not found` );
	}

	element.model.set( STRUCTURE_LOCKED_KEY, locked );

	window.dispatchEvent(
		new CustomEvent< StructureLockChangeDetail >( STRUCTURE_LOCK_CHANGE_EVENT, { detail: { elementId, locked } } )
	);
	window.dispatchEvent( new CustomEvent( NAVIGATOR_REFRESH_CHILDREN_EVENT, { detail: { elementId } } ) );

	runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
};
