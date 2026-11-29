import {
	type ElementID,
	getAllDescendants,
	getContainerPart,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';

export function findWidgetPart( root: V1Element, part: string ): V1Element | null {
	return findWidgetParts( root, part )[ 0 ] ?? null;
}

export function findWidgetParts( root: V1Element, part: string ): V1Element[] {
	return findPartsWithin( root, root, part );
}

export function findItemPart( root: V1Element, item: V1Element, part: string ): V1Element | null {
	return findPartsWithin( root, item, part )[ 0 ] ?? null;
}

// Read from the model data: atomic children render asynchronously, so the parts of a new or duplicated item have no
// containers yet when its command ends.
export function findWidgetPartIds( root: V1Element, part: string ): ElementID[] {
	return findPartData( root.model.toJSON() as V1ElementData, part ).map( ( { id } ) => id );
}

export function findPartData( node: V1ElementData, part: string ): V1ElementData[] {
	const matches = node.part === part ? [ node ] : [];

	if ( node.slot ) {
		return matches;
	}

	return [ ...matches, ...( node.elements ?? [] ).flatMap( ( child ) => findPartData( child, part ) ) ];
}

function findPartsWithin( root: V1Element, scope: V1Element, part: string ): V1Element[] {
	return getAllDescendants( scope ).filter(
		( element ) => getContainerPart( element ) === part && findOwnerWidgetRoot( element ) === root
	);
}
