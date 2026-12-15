import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import { getContainer } from './get-container';
import { WIDGET_MARKER_KEYS } from './get-element-widget-markers';
import { type V1ElementWidgetMarker } from './types';

export const ELEMENT_WIDGET_MARKER_CHANGE_EVENT = 'elementor/editor-v2/editor-elements/widget-marker';

// The marker isn't a setting, so no settings command re-renders the element: its view renders its structure again.
export const updateElementWidgetMarker = ( {
	elementId,
	marker,
}: {
	elementId: string;
	marker: V1ElementWidgetMarker;
} ) => {
	const element = getContainer( elementId );

	if ( ! element ) {
		throw new Error( `Element with id ${ elementId } not found` );
	}

	element.model.set( WIDGET_MARKER_KEYS.widget, marker );
	element.view?.render?.();

	runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
	window.dispatchEvent( new CustomEvent( ELEMENT_WIDGET_MARKER_CHANGE_EVENT, { detail: { elementId } } ) );
};
