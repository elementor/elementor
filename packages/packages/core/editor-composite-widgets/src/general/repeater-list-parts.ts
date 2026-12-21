import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetRepeater } from '../types';
import { getRemovablePart } from './general-fields';
import { isPartEnabled } from './part-toggle';

type PartTreeNode = {
	part?: string;
	elements?: PartTreeNode[];
};

export function getDisabledListLevelRemovableParts( rootId: ElementID, repeater: CompositeWidgetRepeater ): string[] {
	const disabled: string[] = [];

	for ( const field of repeater.list_fields ?? [] ) {
		const part = getRemovablePart( field );

		if ( part && ! isPartEnabled( rootId, part ) ) {
			disabled.push( part );
		}
	}

	return disabled;
}

export function omitPartsFromElementTree< TNode extends PartTreeNode >(
	node: TNode,
	partsToOmit: ReadonlySet< string >
): TNode {
	const elements = ( node.elements ?? [] )
		.filter( ( child ) => ! child.part || ! partsToOmit.has( child.part ) )
		.map( ( child ) => omitPartsFromElementTree( child, partsToOmit ) );

	return { ...node, elements };
}
