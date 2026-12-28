import {
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	getElementLabel,
	type V1ElementWidgetMarker,
} from '@elementor/editor-elements';
import { undoable } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { getElementModel } from '../../general/find-widget-part';
import { writeWidgetMarker } from '../../widget-marker/write-widget-marker';
import { getApplyToAllOffIds, withApplyToAllOffIds } from './apply-to-all-values';

type SetApplyToAllPayload = {
	rootId: ElementID;
	elementId: ElementID;
	isOn: boolean;
};

export const setApplyToAll = undoable(
	{
		do: ( { rootId, elementId, isOn }: SetApplyToAllPayload ): V1ElementWidgetMarker | null => {
			const previous = getContainerWidgetMarker( getContainer( rootId ) );

			if ( previous ) {
				const otherOffIds = getApplyToAllOffIds( previous.values ).filter(
					( id ) => id !== elementId && null !== getElementModel( id )
				);

				writeWidgetMarker( rootId, {
					...previous,
					values: withApplyToAllOffIds( previous.values, isOn ? otherOffIds : [ ...otherOffIds, elementId ] ),
				} );
			}

			return previous;
		},
		undo: ( { rootId }: SetApplyToAllPayload, previous ) => {
			if ( previous ) {
				writeWidgetMarker( rootId, previous );
			}
		},
	},
	{
		title: ( { elementId } ) => getElementLabel( elementId ),
		subtitle: ( { isOn } ) =>
			isOn ? __( 'Apply to all turned on', 'elementor' ) : __( 'Apply to all turned off', 'elementor' ),
	}
);
