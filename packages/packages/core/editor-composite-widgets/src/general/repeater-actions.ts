import {
	type CreateElementParams,
	createElements,
	duplicateElements,
	type ElementID,
	getContainer,
	getElementLabel,
	moveElements,
	removeElements,
	type V1Element,
} from '@elementor/editor-elements';

import { WIDGET_STRUCTURE_ORIGIN } from '../closed-structure/widget-structure-origin';
import { prepareRepeaterItemForInsert } from '../prepare-widget-template-for-insert';
import { type CompositeWidgetRepeater } from '../types';
import { getRepeaterContainer, getRepeaterItemElements, getRepeaterItemIds } from './use-repeater-items';

type RepeaterActionArgs = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
	followers: CompositeWidgetRepeater[];
};

type ItemsArgs = RepeaterActionArgs & { itemIds: ElementID[] };

type MoveArgs = RepeaterActionArgs & { from: number; to: number };

export function addRepeaterItem( { rootId, repeater, followers }: RepeaterActionArgs ) {
	const root = getContainer( rootId );

	if ( ! root || ! getRepeaterContainer( root, repeater ) ) {
		return;
	}

	const newCount = getRepeaterItemIds( root, repeater ).length + 1;

	createElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elements: [ repeater, ...followers ].flatMap( ( member ) => getMissingItems( root, member, newCount ) ),
	} );
}

export function duplicateRepeaterItems( { itemIds, ...args }: ItemsArgs ) {
	duplicateElements( {
		title: getElementLabel( args.rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elementIds: withLinkedItemIds( args, itemIds ),
	} );
}

export function removeRepeaterItems( { itemIds, ...args }: ItemsArgs ) {
	removeElements( {
		title: getElementLabel( args.rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elementIds: withLinkedItemIds( args, itemIds ),
	} );
}

export function moveRepeaterItem( { rootId, repeater, followers, from, to }: MoveArgs ) {
	const root = getContainer( rootId );
	const move = root ? getItemMove( root, repeater, from, to ) : null;

	if ( ! root || ! move ) {
		return;
	}

	const linkedMoves = followers.map( ( follower ) => getItemMove( root, follower, from, to ) );

	moveElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		moves: [ move, ...linkedMoves.filter( ( linkedMove ) => null !== linkedMove ) ],
	} );
}

// Copies placed before their repeaters were linked can have a shorter list: it's filled up to the new item's position.
function getMissingItems( root: V1Element, repeater: CompositeWidgetRepeater, count: number ): CreateElementParams[] {
	const container = getRepeaterContainer( root, repeater );

	if ( ! container ) {
		return [];
	}

	const items = getRepeaterItemElements( root, repeater );
	const missingCount = Math.max( 0, count - getRepeaterItemIds( root, repeater ).length );
	const firstIndex = getIndexAfterLastItem( container, items );

	return Array.from( { length: missingCount }, ( _, offset ) => ( {
		container,
		model: prepareRepeaterItemForInsert( repeater.prototype ) as CreateElementParams[ 'model' ],
		options: { at: firstIndex + offset },
	} ) );
}

function withLinkedItemIds( { rootId, repeater, followers }: RepeaterActionArgs, itemIds: ElementID[] ): ElementID[] {
	const root = getContainer( rootId );

	if ( ! root || ! followers.length ) {
		return itemIds;
	}

	const leaderIds = getRepeaterItemIds( root, repeater );
	const followerIds = followers.map( ( follower ) => getRepeaterItemIds( root, follower ) );

	return itemIds.flatMap( ( itemId ) => {
		const position = leaderIds.indexOf( itemId );
		const linkedIds = followerIds.map( ( ids ) => ids[ position ] ).filter( Boolean );

		return [ itemId, ...linkedIds ];
	} );
}

function getItemMove( root: V1Element, repeater: CompositeWidgetRepeater, from: number, to: number ) {
	const container = getRepeaterContainer( root, repeater );
	const items = getRepeaterItemElements( root, repeater );
	const element = items[ from ];
	const targetItem = items[ Math.min( to, items.length - 1 ) ];

	if ( ! container || ! element || ! targetItem ) {
		return null;
	}

	return { element, targetContainer: container, options: { at: getChildIndex( container, targetItem ) } };
}

function getIndexAfterLastItem( container: V1Element, items: V1Element[] ): number {
	const lastItem = items[ items.length - 1 ];

	return lastItem ? getChildIndex( container, lastItem ) + 1 : container.children?.length ?? 0;
}

function getChildIndex( container: V1Element, child: V1Element ): number {
	return ( container.children ?? [] ).findIndex( ( { id } ) => id === child.id );
}
