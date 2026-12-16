import { type ElementID } from '../types';
import { getContainer } from './get-container';
import { getCurrentDocumentContainer } from './get-current-document-container';
import { getHostDocumentContainer } from './get-host-document-container';
import { type V1Element } from './types';

function collectElements( container: V1Element | null ): V1Element[] {
	if ( ! container ) {
		return [];
	}

	const liveChildren = getLiveChildrenById( container );

	const children = [ ...( container.model.get( 'elements' ) ?? [] ) ].flatMap( ( childModel ) => {
		const childId = childModel.get( 'id' );

		return collectElements( liveChildren.get( childId ) ?? getContainer( childId ) );
	} );

	return [ container, ...children ];
}

// `getContainer` searches the whole preview view tree per id, so resolving every child through it is quadratic.
// The parent's children are used when their view is still alive, and anything else falls back to the full lookup.
function getLiveChildrenById( container: V1Element ): Map< ElementID, V1Element > {
	const liveChildren = ( container.children ?? [] ).filter( ( child ) => child.view && ! child.view.isDestroyed );

	return new Map( liveChildren.map( ( child ) => [ child.id, child ] ) );
}

export function getElements( root?: ElementID ): V1Element[] {
	const container = root ? getContainer( root ) : getCurrentDocumentContainer();

	return collectElements( container );
}

export function getHostDocumentElements(): V1Element[] {
	return collectElements( getHostDocumentContainer() );
}
