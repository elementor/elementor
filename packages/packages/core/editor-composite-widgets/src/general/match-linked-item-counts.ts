import { type V1Element, type V1ElementData } from '@elementor/editor-elements';

import { prepareRepeaterItemForInsert } from '../prepare-widget-template-for-insert';
import { type CompositeWidgetDefinition, type CompositeWidgetRepeater } from '../types';
import { getLeader, getRepeaters } from './general-fields';
import { getRepeaterContainer, getRepeaterItemIds } from './use-repeater-items';

// Items can be added or removed while a list that follows another one is hidden, so it's shown again with its
// leader's item count.
export function matchLinkedItemCounts(
	root: V1Element,
	definition: CompositeWidgetDefinition,
	partData: V1ElementData
): V1ElementData {
	return getRepeaters( definition )
		.filter( ( { follows } ) => follows )
		.reduce( ( data, follower ) => {
			const leader = getLeader( definition, follower );

			return getRepeaterContainer( root, leader )
				? withItemCount( data, follower, getRepeaterItemIds( root, leader ).length )
				: data;
		}, partData );
}

function withItemCount( node: V1ElementData, repeater: CompositeWidgetRepeater, count: number ): V1ElementData {
	const children = node.elements ?? [];

	if ( node.part !== repeater.container ) {
		return node.slot
			? node
			: { ...node, elements: children.map( ( child ) => withItemCount( child, repeater, count ) ) };
	}

	const isItem = ( { part }: V1ElementData ) => part === repeater.item;
	const items = children.filter( isItem );
	const extraItems = new Set( items.slice( count ) );
	const newItems = Array.from( { length: Math.max( 0, count - items.length ) }, () =>
		prepareRepeaterItemForInsert( repeater.prototype )
	);
	const kept = children.filter( ( child ) => ! extraItems.has( child ) );
	const indexAfterLastItem = kept.reduce( ( last, child, index ) => ( isItem( child ) ? index + 1 : last ), 0 );
	const insertAt = items.length ? indexAfterLastItem : kept.length;

	return { ...node, elements: [ ...kept.slice( 0, insertAt ), ...newItems, ...kept.slice( insertAt ) ] };
}
