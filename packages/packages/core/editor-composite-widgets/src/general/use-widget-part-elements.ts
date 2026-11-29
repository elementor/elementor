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

import { findItemPart, findWidgetPart } from './find-widget-part';

export type WidgetPartElement = {
	element: Element;
	elementType: ElementType;
	settings: Record< string, AnyTransformable | null >;
};

type WidgetPartElements = Record< string, WidgetPartElement | null >;

export function useWidgetPartElements( rootId: ElementID, parts: string[], itemId?: ElementID ): WidgetPartElements {
	const partsKey = parts.join( ',' );

	return useListenTo(
		[
			commandEndEvent( 'document/elements/set-settings' ),
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
		],
		() => getWidgetPartElements( rootId, parts, itemId ),
		[ rootId, partsKey, itemId ]
	);
}

function getWidgetPartElements( rootId: ElementID, parts: string[], itemId?: ElementID ): WidgetPartElements {
	const root = getContainer( rootId );
	const item = itemId ? getContainer( itemId ) : null;

	if ( ! root || ( itemId && ! item ) ) {
		return {};
	}

	return Object.fromEntries(
		[ ...new Set( parts ) ].map( ( part ) => [ part, getWidgetPartElement( root, part, item ) ] )
	);
}

function getWidgetPartElement( root: V1Element, part: string, item: V1Element | null ): WidgetPartElement | null {
	const container = item ? findItemPart( root, item, part ) : findWidgetPart( root, part );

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
