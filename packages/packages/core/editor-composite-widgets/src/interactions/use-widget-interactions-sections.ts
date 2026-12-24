import { type ElementID, getContainer, type V1Element } from '@elementor/editor-elements';

import { findWidgetPart } from '../general/find-widget-part';
import { getGeneralEntries, isRepeater } from '../general/general-fields';
import { PART_STRUCTURE_EVENTS } from '../general/part-structure-events';
import { getRepeaterItemElements } from '../general/use-repeater-items';
import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import {
	type CompositeWidgetDefinition,
	type CompositeWidgetInteractionsField,
	type CompositeWidgetInteractionsSection,
	type CompositeWidgetRepeater,
	type CompositeWidgetTemplateNode,
} from '../types';

export type WidgetInteractionsItem =
	| {
			elementId: ElementID;
			label: string;
	  }
	| {
			elementId: ElementID;
			itemId: ElementID;
			itemIndex: number;
	  }
	| {
			part: string;
			heading: string;
	  };

export type WidgetInteractionsSection = {
	title: string;
	items: WidgetInteractionsItem[];
};

export function useWidgetInteractionsSections(
	rootId: ElementID,
	definition: CompositeWidgetDefinition
): WidgetInteractionsSection[] {
	return useThrottledListenTo(
		PART_STRUCTURE_EVENTS,
		() => getWidgetInteractionsSections( rootId, definition ),
		[ rootId, definition ],
		{ isEqual: haveSameSections }
	);
}

function haveSameSections( previous: WidgetInteractionsSection[], next: WidgetInteractionsSection[] ): boolean {
	return JSON.stringify( previous ) === JSON.stringify( next );
}

function getWidgetInteractionsSections(
	rootId: ElementID,
	definition: CompositeWidgetDefinition
): WidgetInteractionsSection[] {
	const root = getContainer( rootId );

	if ( ! root ) {
		return [];
	}

	const repeaters = getGeneralEntries( definition ).filter( isRepeater );

	return ( definition.interactions?.sections ?? [] )
		.map( ( section ) => resolveSection( root, repeaters, section ) )
		.filter( ( section ) => section.items.length > 0 );
}

function resolveSection(
	root: V1Element,
	repeaters: CompositeWidgetRepeater[],
	section: CompositeWidgetInteractionsSection
): WidgetInteractionsSection {
	const hasSeveralFields = section.fields.length > 1;

	return {
		title: section.section,
		items: section.fields.flatMap( ( field ) => resolveFieldItems( root, repeaters, field, hasSeveralFields ) ),
	};
}

function resolveFieldItems(
	root: V1Element,
	repeaters: CompositeWidgetRepeater[],
	field: CompositeWidgetInteractionsField,
	hasSeveralFields: boolean
): WidgetInteractionsItem[] {
	const { part } = field.target;
	const repeater = repeaters.find( ( candidate ) => containsPart( candidate.prototype, part ) );

	if ( repeater ) {
		const items = getRepeaterItemElements( root, repeater ).flatMap( ( item, itemIndex ) => {
			const elementId = findPartElementId( root, part, item );

			return elementId ? [ { elementId, itemId: item.id, itemIndex } ] : [];
		} );

		return hasSeveralFields && items.length ? [ { part, heading: field.label }, ...items ] : items;
	}

	const elementId = findPartElementId( root, part );

	return elementId ? [ { elementId, label: field.label } ] : [];
}

// Only rendered parts: InteractionsTab throws for an ID without a container, and rendering one refreshes the list.
function findPartElementId( root: V1Element, part: string, scope: V1Element = root ): ElementID | null {
	return findWidgetPart( root, part, scope )?.id ?? null;
}

function containsPart( node: CompositeWidgetTemplateNode, part: string ): boolean {
	if ( node.part === part ) {
		return true;
	}

	if ( node.slot ) {
		return false;
	}

	return ( node.elements ?? [] ).some( ( child ) => containsPart( child, part ) );
}
