import {
	ELEMENT_STYLE_CHANGE_EVENT,
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	getElementLabel,
	type V1ElementWidgetMarker,
} from '@elementor/editor-elements';
import { undoable } from '@elementor/editor-v1-adapters';
import { __, sprintf } from '@wordpress/i18n';

import { type CompositeWidgetPreset } from '../../types';
import { writeWidgetMarker } from '../../widget-marker/write-widget-marker';
import { withPresetValue } from '../../widget-styles/preset-values';

type SetPresetValuePayload = {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
	optionId: string;
};

export const setPresetValue = undoable(
	{
		do: ( { rootId, preset, optionId }: SetPresetValuePayload ) => {
			const previous = getContainerWidgetMarker( getContainer( rootId ) );

			if ( previous ) {
				writePresetMarker( rootId, {
					...previous,
					values: withPresetValue( previous.values, preset.id, optionId ),
				} );
			}

			return previous;
		},
		undo: ( { rootId }: SetPresetValuePayload, previous ) => {
			if ( previous ) {
				writePresetMarker( rootId, previous );
			}
		},
	},
	{
		title: ( { rootId } ) => getElementLabel( rootId ),
		/* translators: %s: The preset's label, for example "Button style". */
		subtitle: ( { preset } ) => sprintf( __( '%s changed', 'elementor' ), preset.label ),
	}
);

// The parts' widget style classes come from the root's marker, so the root re-renders its whole structure.
function writePresetMarker( rootId: ElementID, marker: V1ElementWidgetMarker ) {
	writeWidgetMarker( rootId, marker );
	window.dispatchEvent( new CustomEvent( ELEMENT_STYLE_CHANGE_EVENT ) );
}
