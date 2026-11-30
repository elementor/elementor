import {
	ELEMENT_STYLE_CHANGE_EVENT,
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	getElementLabel,
	updateElementWidgetMarker,
	type V1ElementWidgetMarker,
} from '@elementor/editor-elements';
import { undoable } from '@elementor/editor-v1-adapters';
import { __, sprintf } from '@wordpress/i18n';

import { type CompositeWidgetPreset } from '../../types';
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
				writeWidgetMarker( rootId, {
					...previous,
					values: withPresetValue( previous.values, preset.id, optionId ),
				} );
			}

			return previous;
		},
		undo: ( { rootId }: SetPresetValuePayload, previous ) => {
			if ( previous ) {
				writeWidgetMarker( rootId, previous );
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
function writeWidgetMarker( rootId: ElementID, marker: V1ElementWidgetMarker ) {
	if ( ! getContainer( rootId ) ) {
		return;
	}

	updateElementWidgetMarker( { elementId: rootId, marker } );
	window.dispatchEvent( new CustomEvent( ELEMENT_STYLE_CHANGE_EVENT ) );
}
