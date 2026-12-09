import {
	type ElementID,
	getContainer,
	updateElementWidgetMarker,
	type V1ElementWidgetMarker,
} from '@elementor/editor-elements';

export const WIDGET_MARKER_CHANGE_EVENT = 'elementor/composite-widgets/widget-marker/change';

export function writeWidgetMarker( rootId: ElementID, marker: V1ElementWidgetMarker ) {
	if ( ! getContainer( rootId ) ) {
		return;
	}

	updateElementWidgetMarker( { elementId: rootId, marker } );
	window.dispatchEvent( new CustomEvent( WIDGET_MARKER_CHANGE_EVENT, { detail: { rootId } } ) );
}
