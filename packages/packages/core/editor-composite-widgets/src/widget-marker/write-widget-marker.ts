import {
	type ElementID,
	getContainer,
	updateElementWidgetMarker,
	type V1ElementWidgetMarker,
} from '@elementor/editor-elements';

export function writeWidgetMarker( rootId: ElementID, marker: V1ElementWidgetMarker ) {
	if ( ! getContainer( rootId ) ) {
		return;
	}

	updateElementWidgetMarker( { elementId: rootId, marker } );
}
