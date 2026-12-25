import { type ElementID, getContainer, type V1Element } from '@elementor/editor-elements';

import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { type CompositeWidgetRepeater } from '../types';
import { findWidgetPart, findWidgetPartModels } from './find-widget-part';
import { PART_STRUCTURE_EVENTS } from './part-structure-events';

export type RepeaterItemValue = {
	id: ElementID;
};

export function useRepeaterItems( rootId: ElementID, repeater: CompositeWidgetRepeater ): RepeaterItemValue[] {
	return useThrottledListenTo(
		PART_STRUCTURE_EVENTS,
		() => getRepeaterItemValues( rootId, repeater ),
		[ rootId, repeater ],
		{ isEqual: haveSameIds }
	);
}

export function getRepeaterContainer( root: V1Element, repeater: CompositeWidgetRepeater ): V1Element | null {
	return findWidgetPart( root, repeater.container );
}

export function getRepeaterItemIds( root: V1Element, repeater: CompositeWidgetRepeater ): ElementID[] {
	const [ container ] = findWidgetPartModels( root.model, repeater.container );

	if ( ! container ) {
		return [];
	}

	return findWidgetPartModels( container, repeater.item ).map( ( model ) => model.get( 'id' ) );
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

function haveSameIds( previous: RepeaterItemValue[], next: RepeaterItemValue[] ): boolean {
	return previous.length === next.length && previous.every( ( item, index ) => item.id === next[ index ].id );
}
