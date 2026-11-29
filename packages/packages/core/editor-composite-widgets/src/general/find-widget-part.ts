import { getAllDescendants, getContainerPart, type V1Element } from '@elementor/editor-elements';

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

function findPartsWithin( root: V1Element, scope: V1Element, part: string ): V1Element[] {
	return getAllDescendants( scope ).filter(
		( element ) => getContainerPart( element ) === part && findOwnerWidgetRoot( element ) === root
	);
}
