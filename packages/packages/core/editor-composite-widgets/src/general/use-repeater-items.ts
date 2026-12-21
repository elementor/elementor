import { type ElementID, getContainer, type V1Element } from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetRepeater } from '../types';
import { findWidgetPart, findWidgetPartIds } from './find-widget-part';

export type RepeaterItemValue = {
	id: ElementID;
};

export function useRepeaterItems( rootId: ElementID, repeater: CompositeWidgetRepeater ): RepeaterItemValue[] {
	return useListenTo(
		[
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
			commandEndEvent( 'document/elements/move' ),
			commandEndEvent( 'document/elements/duplicate' ),
			commandEndEvent( 'document/history/undo' ),
			commandEndEvent( 'document/history/redo' ),
		],
		() => getRepeaterItemValues( rootId, repeater ),
		[ rootId, repeater ]
	);
}

export function getRepeaterContainer( root: V1Element, repeater: CompositeWidgetRepeater ): V1Element | null {
	return findWidgetPart( root, repeater.container );
}

export function getRepeaterItemIds( root: V1Element, repeater: CompositeWidgetRepeater ): ElementID[] {
	const container = getRepeaterContainer( root, repeater );

	if ( ! container ) {
		return [];
	}

	return findWidgetPartIds( container, repeater.item );
}

export function getRepeaterItemElements( root: V1Element, repeater: CompositeWidgetRepeater ): V1Element[] {
	return getRepeaterItemIds( root, repeater )
		.map( ( id ) => getContainer( id ) )
		.filter( ( item ): item is V1Element => Boolean( item ) );
}

function getRepeaterItemValues( rootId: ElementID, repeater: CompositeWidgetRepeater ): RepeaterItemValue[] {
	const root = getContainer( rootId );

	if ( ! root ) {
		return [];
	}

	return getRepeaterItemIds( root, repeater ).map( ( id ) => ( { id } ) );
}
