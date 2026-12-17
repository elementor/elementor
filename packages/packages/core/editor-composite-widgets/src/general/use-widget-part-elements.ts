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
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { findWidgetPart } from './find-widget-part';

export type WidgetPartElement = {
	element: Element;
	elementType: ElementType;
	settings: Record< string, AnyTransformable | null >;
};

type WidgetPartElements = Record< string, WidgetPartElement | null >;

export function useWidgetPartElements( rootId: ElementID, parts: string[], scopeId?: ElementID ): WidgetPartElements {
	const partsKey = parts.join( ',' );

	return useListenTo(
		[
			commandEndEvent( 'document/elements/set-settings' ),
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
			commandEndEvent( 'document/elements/duplicate' ),
			commandEndEvent( 'document/elements/move' ),
		],
		() => getWidgetPartElements( rootId, parts, scopeId ),
		[ rootId, partsKey, scopeId ]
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
