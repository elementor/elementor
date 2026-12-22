import { getContainerPart, type V1Element } from '@elementor/editor-elements';

import { type CompositeWidgetDefinition, type CompositeWidgetTemplateNode } from '../types';
import { getGeneralEntries, isRepeater } from './general-fields';

export type PartTemplateLocation = {
	parentNode: CompositeWidgetTemplateNode;
	partNode: CompositeWidgetTemplateNode;
	partIndex: number;
};

const locationsByDefinition = new WeakMap< CompositeWidgetDefinition, Map< string, PartTemplateLocation | null > >();

export function findPartInDefinition(
	definition: CompositeWidgetDefinition,
	part: string
): PartTemplateLocation | null {
	const locations = locationsByDefinition.get( definition ) ?? new Map< string, PartTemplateLocation | null >();

	if ( ! locations.has( part ) ) {
		locations.set( part, locatePartInDefinition( definition, part ) );
		locationsByDefinition.set( definition, locations );
	}

	return locations.get( part ) ?? null;
}

function locatePartInDefinition( definition: CompositeWidgetDefinition, part: string ): PartTemplateLocation | null {
	for ( const entry of getGeneralEntries( definition ) ) {
		if ( ! isRepeater( entry ) || ! entry.prototype ) {
			continue;
		}

		const inPrototype = findPartInTree( entry.prototype, part );

		if ( inPrototype ) {
			return inPrototype;
		}
	}

	return findPartInTree( definition.template, part );
}

export function resolvePartInsertIndex(
	templateChildren: CompositeWidgetTemplateNode[],
	partIndex: number,
	liveChildren: V1Element[]
): number {
	for ( let index = partIndex - 1; index >= 0; index-- ) {
		const siblingPart = templateChildren[ index ].part;

		if ( ! siblingPart ) {
			continue;
		}

		const liveIndex = findLastPartIndex( liveChildren, siblingPart );

		if ( liveIndex >= 0 ) {
			return liveIndex + 1;
		}
	}

	for ( let index = partIndex + 1; index < templateChildren.length; index++ ) {
		const siblingPart = templateChildren[ index ].part;

		if ( ! siblingPart ) {
			continue;
		}

		const liveIndex = liveChildren.findIndex( ( child ) => getContainerPart( child ) === siblingPart );

		if ( liveIndex >= 0 ) {
			return liveIndex;
		}
	}

	return 0;
}

function findPartInTree( node: CompositeWidgetTemplateNode, part: string ): PartTemplateLocation | null {
	if ( node.slot ) {
		return null;
	}

	const children = node.elements ?? [];

	for ( let index = 0; index < children.length; index++ ) {
		const child = children[ index ];

		if ( child.part === part ) {
			return { parentNode: node, partNode: child, partIndex: index };
		}

		const nested = findPartInTree( child, part );

		if ( nested ) {
			return nested;
		}
	}

	return null;
}

function findLastPartIndex( liveChildren: V1Element[], part: string ): number {
	for ( let index = liveChildren.length - 1; index >= 0; index-- ) {
		if ( getContainerPart( liveChildren[ index ] ) === part ) {
			return index;
		}
	}

	return -1;
}
