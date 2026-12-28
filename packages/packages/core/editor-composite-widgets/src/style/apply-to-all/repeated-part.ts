import {
	type Element,
	type ElementID,
	findClosestContainer,
	getContainer,
	getContainerPart,
	getContainerWidgetMarker,
	type V1Element,
} from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../../closed-structure/find-locking-widget-root';
import { findWidgetPartIds } from '../../general/find-widget-part';
import { getGeneralEntries, isRepeater } from '../../general/general-fields';
import { getRepeaterItemIds } from '../../general/use-repeater-items';
import { getCompositeWidgetDefinition } from '../../sync/get-composite-widget-definition';
import { type CompositeWidgetRepeater } from '../../types';
import { getApplyToAllOffIds } from './apply-to-all-values';

type RepeatedPart = {
	root: V1Element;
	repeater: CompositeWidgetRepeater;
	item: V1Element;
	part: string;
};

export type ApplyToAllState = {
	rootId: ElementID;
	itemId: ElementID;
	itemIndex: number;
	isOn: boolean;
	linkedElementIds: ElementID[];
};

export function isRepeatedPart( element: Element ): boolean {
	return null !== findRepeatedPart( element.id );
}

export function getApplyToAllState( elementId: ElementID ): ApplyToAllState | null {
	const repeatedPart = findRepeatedPart( elementId );

	if ( ! repeatedPart ) {
		return null;
	}

	const { root, repeater, item, part } = repeatedPart;
	const offIds = getApplyToAllOffIds( getContainerWidgetMarker( root )?.values );
	const isOn = ! offIds.includes( elementId );

	return {
		rootId: root.id,
		itemId: item.id,
		itemIndex: getRepeaterItemIds( root, repeater ).indexOf( item.id ),
		isOn,
		linkedElementIds: isOn
			? findWidgetPartIds( root, part ).filter( ( id ) => id !== elementId && ! offIds.includes( id ) )
			: [],
	};
}

function findRepeatedPart( elementId: ElementID ): RepeatedPart | null {
	const element = getContainer( elementId );
	const part = getContainerPart( element );
	const root = element ? findOwnerWidgetRoot( element ) : null;
	const marker = getContainerWidgetMarker( root );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! element || ! part || ! root || ! definition ) {
		return null;
	}

	const repeaters = getGeneralEntries( definition ).filter( isRepeater );
	const findRepeater = ( container: V1Element ) =>
		repeaters.find( ( repeater ) => repeater.item === getContainerPart( container ) );

	const item = findClosestContainer(
		element,
		( container ) => container.id === root.id || Boolean( findRepeater( container ) )
	);
	const repeater = item ? findRepeater( item ) : null;

	return item && repeater ? { root, repeater, item, part } : null;
}
