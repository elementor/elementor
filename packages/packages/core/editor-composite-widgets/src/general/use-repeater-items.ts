import { extractInlineHtmlContent, htmlToPlainText } from '@elementor/editor-controls';
import {
	type ElementID,
	getContainer,
	getContainerPart,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetRepeater } from '../types';
import { findWidgetPart } from './find-widget-part';

export type RepeaterItemValue = {
	id: ElementID;
	label: string;
};

export function useRepeaterItems( rootId: ElementID, repeater: CompositeWidgetRepeater ): RepeaterItemValue[] {
	return useListenTo(
		[
			commandEndEvent( 'document/elements/set-settings' ),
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

	return getRepeaterItemElements( root, repeater ).map( ( item ) => ( {
		id: item.id,
		label: getItemLabel( item, repeater ),
	} ) );
}

// Read from the item's model data: atomic children render asynchronously, so a new item's parts have no containers
// yet when its create command ends.
function getItemLabel( item: V1Element, repeater: CompositeWidgetRepeater ): string {
	if ( ! repeater.item_label ) {
		return '';
	}

	const { part, prop } = repeater.item_label;
	const labelNode = findPartData( item.model.toJSON() as V1ElementData, part );

	return htmlToPlainText( extractInlineHtmlContent( labelNode?.settings?.[ prop ] ?? null ) ).trim();
}

function findPartData( node: V1ElementData, part: string ): V1ElementData | null {
	if ( node.part === part ) {
		return node;
	}

	if ( node.slot ) {
		return null;
	}

	for ( const child of node.elements ?? [] ) {
		const found = findPartData( child, part );

		if ( found ) {
			return found;
		}
	}

	return null;
}
