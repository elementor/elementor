import { type ElementID, getContainer, type V1Element } from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { findWidgetParts } from '../general/find-widget-part';
import { type CompositeWidgetDefinition, type CompositeWidgetInteractionsEntry } from '../types';

export type WidgetInteractionsSection = {
	elementId: ElementID;
	label: string;
};

export function useWidgetInteractionsSections(
	rootId: ElementID,
	definition: CompositeWidgetDefinition
): WidgetInteractionsSection[] {
	return useListenTo(
		[
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
			commandEndEvent( 'document/elements/move' ),
		],
		() => getWidgetInteractionsSections( rootId, definition ),
		[ rootId, definition ]
	);
}

function getWidgetInteractionsSections(
	rootId: ElementID,
	definition: CompositeWidgetDefinition
): WidgetInteractionsSection[] {
	const root = getContainer( rootId );

	if ( ! root ) {
		return [];
	}

	return ( definition.interactions ?? [] ).flatMap( ( entry ) => getEntrySections( root, entry ) );
}

function getEntrySections( root: V1Element, entry: CompositeWidgetInteractionsEntry ): WidgetInteractionsSection[] {
	const instances = findWidgetParts( root, entry.part );
	const isRepeated = instances.length > 1;

	return instances.map( ( instance, index ) => ( {
		elementId: instance.id,
		label: isRepeated ? `${ entry.label } ${ index + 1 }` : entry.label,
	} ) );
}
