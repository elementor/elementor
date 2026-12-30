import {
	type ElementID,
	findClosestContainer,
	getAllDescendants,
	getContainer,
	getContainerPart,
	getContainerWidgetMarker,
	type V1Element,
} from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition } from '../types';

// Same rule as the PHP `Declared_Events`: the closest widget with a handler owns the element, and an event reaches the
// part that fires it, its ancestors and its descendants.
export function getDeclaredEvents( elementId: ElementID ): string[] {
	const element = getContainer( elementId );
	const root = findClosestContainer( element, hasFrontendHandlers );

	if ( ! element || ! root ) {
		return [];
	}

	const relatedParts = [ ...getAncestorsUpTo( root, element ), ...getAllDescendants( element ) ]
		.filter( ( related ) => findOwnerWidgetRoot( related ) === root )
		.map( getContainerPart );

	return ( getDefinition( root )?.events ?? [] )
		.filter( ( { part } ) => relatedParts.includes( part ) )
		.map( ( { name } ) => name );
}

function getAncestorsUpTo( root: V1Element, element: V1Element ): V1Element[] {
	return element === root || ! element.parent ? [] : [ element.parent, ...getAncestorsUpTo( root, element.parent ) ];
}

function hasFrontendHandlers( element: V1Element ): boolean {
	return Boolean( getDefinition( element )?.has_frontend_handlers );
}

function getDefinition( element: V1Element ): CompositeWidgetDefinition | null {
	const marker = getContainerWidgetMarker( element );

	return marker ? getCompositeWidgetDefinition( marker.id ) : null;
}
