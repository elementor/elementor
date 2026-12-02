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
import { getRepeaterContainer, getRepeaterItemElements } from './use-repeater-items';

const MIN_ITEMS_FLOOR = 0;

type RepeaterActionArgs = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
};

type ItemsArgs = RepeaterActionArgs & { itemIds: ElementID[] };

type MoveArgs = RepeaterActionArgs & { from: number; to: number };

export function addRepeaterItem( { rootId, repeater }: RepeaterActionArgs ) {
	const root = getContainer( rootId );
	const container = root ? getRepeaterContainer( root, repeater ) : null;

	if ( ! root || ! container ) {
		return;
	}

	createElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elements: [
			{
				container,
				model: prepareRepeaterItemForInsert( repeater.prototype ) as CreateElementParams[ 'model' ],
				options: { at: getIndexAfterLastItem( container, getRepeaterItemElements( root, repeater ) ) },
			},
		],
	} );
}

export function duplicateRepeaterItems( { rootId, itemIds }: ItemsArgs ) {
	duplicateElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elementIds: itemIds,
	} );
}

export function removeRepeaterItems( { rootId, repeater, itemIds }: ItemsArgs ) {
	const root = getContainer( rootId );
	const itemCount = root ? getRepeaterItemElements( root, repeater ).length : 0;
	const removableCount = itemCount - ( repeater.min ?? MIN_ITEMS_FLOOR );

	if ( removableCount <= 0 ) {
		return;
	}

	removeElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elementIds: itemIds.slice( 0, removableCount ),
	} );
}

export function moveRepeaterItem( { rootId, repeater, from, to }: MoveArgs ) {
	const root = getContainer( rootId );
	const container = root ? getRepeaterContainer( root, repeater ) : null;
	const items = root ? getRepeaterItemElements( root, repeater ) : [];
	const movedItem = items[ from ];
	const targetItem = items[ to ];

	if ( ! container || ! movedItem || ! targetItem ) {
		return;
	}

	moveElements( {
		title: getElementLabel( rootId ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		moves: [
			{
				element: movedItem,
				targetContainer: container,
				options: { at: getChildIndex( container, targetItem ) },
			},
		],
	} );
}

function getIndexAfterLastItem( container: V1Element, items: V1Element[] ): number {
	const lastItem = items[ items.length - 1 ];

	return lastItem ? getChildIndex( container, lastItem ) + 1 : container.children?.length ?? 0;
}

function getChildIndex( container: V1Element, child: V1Element ): number {
	return ( container.children ?? [] ).findIndex( ( { id } ) => id === child.id );
}
