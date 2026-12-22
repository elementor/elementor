import {
	type Element,
	type ElementID,
	type ElementType,
	getElementType,
	type V1Element,
} from '@elementor/editor-elements';
import { type AnyTransformable } from '@elementor/editor-props';
import { commandEndEvent } from '@elementor/editor-v1-adapters';

import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { findWidgetPartModels, getElementModel, type V1Model } from './find-widget-part';
import { PART_STRUCTURE_EVENTS } from './part-structure-events';

export type WidgetPartElement = {
	element: Element;
	elementType: ElementType;
	settings: Record< string, AnyTransformable | null >;
};

type WidgetPartElements = Record< string, WidgetPartElement | null >;

const WIDGET_PART_ELEMENTS_EVENTS = [ ...PART_STRUCTURE_EVENTS, commandEndEvent( 'document/elements/set-settings' ) ];

export function useWidgetPartElements( scopeId: ElementID, parts: string[] ): WidgetPartElements {
	const partsKey = parts.join( ',' );

	return useThrottledListenTo(
		WIDGET_PART_ELEMENTS_EVENTS,
		() => getWidgetPartElements( scopeId, parts ),
		[ scopeId, partsKey ],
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

function getWidgetPartElements( scopeId: ElementID, parts: string[] ): WidgetPartElements {
	const scope = getElementModel( scopeId );

	if ( ! scope ) {
		return {};
	}

	return Object.fromEntries(
		[ ...new Set( parts ) ].map( ( part ) => [ part, getWidgetPartElement( scope, part ) ] )
	);
}

function getWidgetPartElement( scope: V1Model, part: string ): WidgetPartElement | null {
	const [ model ] = findWidgetPartModels( scope, part );

	return model ? toWidgetPartElement( model ) : null;
}

export function toWidgetPartElement( model: V1Model ): WidgetPartElement | null {
	const type = model.get( 'widgetType' ) || model.get( 'elType' );
	const elementType = getElementType( type );

	if ( ! elementType ) {
		return null;
	}

	return {
		element: { id: model.get( 'id' ), type },
		elementType,
		settings: getModelSettings( model, Object.keys( elementType.propsSchema ) ),
	};
}

function getModelSettings( model: V1Model, keys: string[] ): WidgetPartElement[ 'settings' ] {
	const settings = model.get( 'settings' ) as unknown as V1Element[ 'settings' ] | undefined;

	return Object.fromEntries( keys.map( ( key ) => [ key, ( settings?.get( key ) as AnyTransformable ) ?? null ] ) );
}
