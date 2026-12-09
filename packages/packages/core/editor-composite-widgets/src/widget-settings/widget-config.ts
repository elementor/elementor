import { HISTORY_DEBOUNCE_WAIT } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer, getContainerWidgetMarker, getElementLabel } from '@elementor/editor-elements';
import { type AnyTransformable } from '@elementor/editor-props';
import { undoable } from '@elementor/editor-v1-adapters';
import { __, sprintf } from '@wordpress/i18n';

import { writeWidgetMarker } from '../widget-marker/write-widget-marker';

export type WidgetConfig = Record< string, AnyTransformable | null >;

export function readWidgetConfig( rootId: ElementID ): WidgetConfig {
	return ( getContainerWidgetMarker( getContainer( rootId ) )?.config ?? {} ) as WidgetConfig;
}

// Only set values are stored: a cleared setting is removed, and its default applies at render.
export function writeWidgetConfig( rootId: ElementID, config: WidgetConfig ) {
	const marker = getContainerWidgetMarker( getContainer( rootId ) );

	if ( ! marker ) {
		return;
	}

	const { config: _previous, ...rest } = marker;
	const setValues = Object.fromEntries( Object.entries( config ).filter( ( [ , value ] ) => null !== value ) );

	writeWidgetMarker( rootId, Object.keys( setValues ).length ? { ...rest, config: setValues } : rest );
}

export function createUndoableWidgetConfigUpdate( rootId: ElementID, settingLabel: string ) {
	return undoable(
		{
			do: ( config: WidgetConfig ) => {
				const previous = readWidgetConfig( rootId );

				writeWidgetConfig( rootId, config );

				return previous;
			},
			undo: ( _: WidgetConfig, previous ) => {
				writeWidgetConfig( rootId, previous );
			},
		},
		{
			title: getElementLabel( rootId ),
			/* translators: %s: The setting's label, for example "Duration". */
			subtitle: sprintf( __( '%s edited', 'elementor' ), settingLabel ),
			debounce: { wait: HISTORY_DEBOUNCE_WAIT },
		}
	);
}
