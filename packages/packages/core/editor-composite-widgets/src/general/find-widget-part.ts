import {
	type ElementID,
	findChildrenRecursive,
	getAllDescendants,
	getContainerPart,
	type V1Element,
} from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';

type V1Model = V1Element[ 'model' ];

export function findWidgetPart( root: V1Element, part: string, scope: V1Element = root ): V1Element | null {
	return getAllDescendants( scope ).find( ( element ) => isWidgetPart( root, element, part ) ) ?? null;
}

export function findWidgetParts( root: V1Element, part: string, scope: V1Element = root ): V1Element[] {
	return getAllDescendants( scope ).filter( ( element ) => isWidgetPart( root, element, part ) );
}

// Read from the models: atomic children render asynchronously, so the parts of a new or duplicated item have no
// containers yet when its command ends.
export function findWidgetPartIds( root: V1Element, part: string ): ElementID[] {
	const isPart = ( model: V1Model ) => model.get( 'part' ) === part;
	const isOutsideSlot = ( model: V1Model ) => ! model.get( 'slot' );
	const descendants = findChildrenRecursive( root.model, isPart, isOutsideSlot ).map( ( { model } ) => model );

	return [ ...( isPart( root.model ) ? [ root.model ] : [] ), ...descendants ].map( ( model ) => model.get( 'id' ) );
}

function isWidgetPart( root: V1Element, element: V1Element, part: string ): boolean {
	return getContainerPart( element ) === part && findOwnerWidgetRoot( element ) === root;
}
