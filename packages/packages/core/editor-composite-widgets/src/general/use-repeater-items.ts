import { type ElementID, getContainer, getContainerPart, type V1Element } from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetRepeater } from '../types';
import { findWidgetPart } from './find-widget-part';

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
		],
		() => getRepeaterItemValues( rootId, repeater ),
		[ rootId, repeater ]
	);
}

export function getRepeaterContainer( root: V1Element, repeater: CompositeWidgetRepeater ): V1Element | null {
	return findWidgetPart( root, repeater.container );
}

export function getRepeaterItemElements( root: V1Element, repeater: CompositeWidgetRepeater ): V1Element[] {
	const container = getRepeaterContainer( root, repeater );

	return ( container?.children ?? [] ).filter( ( child ) => getContainerPart( child ) === repeater.item );
}

function getRepeaterItemValues( rootId: ElementID, repeater: CompositeWidgetRepeater ): RepeaterItemValue[] {
	const root = getContainer( rootId );

	if ( ! root ) {
		return [];
	}

	return getRepeaterItemElements( root, repeater ).map( ( item ) => ( { id: item.id } ) );
}
