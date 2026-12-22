import {
	type Element,
	type ElementID,
	type ElementType,
	getContainer,
	getElementSettings,
	getElementType,
	type V1Element,
} from '@elementor/editor-elements';
import { type AnyTransformable } from '@elementor/editor-props';
import { commandEndEvent } from '@elementor/editor-v1-adapters';

import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { findWidgetPart } from './find-widget-part';
import { PART_STRUCTURE_EVENTS } from './part-structure-events';

export type WidgetPartElement = {
	element: Element;
	elementType: ElementType;
	settings: Record< string, AnyTransformable | null >;
};

type WidgetPartElements = Record< string, WidgetPartElement | null >;

const WIDGET_PART_ELEMENTS_EVENTS = [ ...PART_STRUCTURE_EVENTS, commandEndEvent( 'document/elements/set-settings' ) ];

export function useWidgetPartElements( rootId: ElementID, parts: string[], scopeId?: ElementID ): WidgetPartElements {
	const partsKey = parts.join( ',' );

	return useThrottledListenTo(
		WIDGET_PART_ELEMENTS_EVENTS,
		() => getWidgetPartElements( rootId, parts, scopeId ),
		[ rootId, partsKey, scopeId ],
		{ isEqual: haveSameWidgetPartElements }
	);
}

function haveSameWidgetPartElements( previous: WidgetPartElements, next: WidgetPartElements ): boolean {
	const parts = Object.keys( next );

	return (
		parts.length === Object.keys( previous ).length &&
		parts.every( ( part ) => isSameWidgetPartElement( previous[ part ], next[ part ] ) )
	);
}

function isSameWidgetPartElement( previous: WidgetPartElement | null | undefined, next: WidgetPartElement | null ) {
	if ( ! previous || ! next ) {
		return previous === next;
	}

	return (
		previous.element.id === next.element.id &&
		previous.elementType.key === next.elementType.key &&
		haveSameValues( previous.settings, next.settings )
	);
}

function haveSameValues( previous: Record< string, unknown >, next: Record< string, unknown > ): boolean {
	const keys = Object.keys( next );

	return (
		keys.length === Object.keys( previous ).length &&
		keys.every( ( key ) => Object.is( previous[ key ], next[ key ] ) )
	);
}

function getWidgetPartElements( rootId: ElementID, parts: string[], scopeId?: ElementID ): WidgetPartElements {
	const root = getContainer( rootId );
	const scope = scopeId ? getContainer( scopeId ) : root;

	if ( ! root || ! scope ) {
		return {};
	}

	return Object.fromEntries(
		[ ...new Set( parts ) ].map( ( part ) => [ part, getWidgetPartElement( root, part, scope ) ] )
	);
}

function getWidgetPartElement( root: V1Element, part: string, scope: V1Element ): WidgetPartElement | null {
	const container = findWidgetPart( root, part, scope );

	return container ? toWidgetPartElement( container ) : null;
}

export function toWidgetPartElement( container: V1Element ): WidgetPartElement | null {
	const type = container.model.get( 'widgetType' ) || container.model.get( 'elType' );
	const elementType = getElementType( type );

	if ( ! elementType ) {
		return null;
	}

	return {
		element: { id: container.id, type },
		elementType,
		settings: getElementSettings< AnyTransformable >( container.id, Object.keys( elementType.propsSchema ) ),
	};
}
