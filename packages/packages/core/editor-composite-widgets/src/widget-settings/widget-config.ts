import { type SettingsFieldStore } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer, getContainerWidgetMarker } from '@elementor/editor-elements';
import { type AnyTransformable } from '@elementor/editor-props';

import { writeWidgetMarker } from '../widget-marker/write-widget-marker';

export type WidgetConfig = Record< string, AnyTransformable | null >;

const EMPTY_CONFIG: WidgetConfig = Object.freeze( {} );

export function readWidgetConfig( rootId: ElementID ): WidgetConfig {
	return ( getContainerWidgetMarker( getContainer( rootId ) )?.config ?? EMPTY_CONFIG ) as WidgetConfig;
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

export const widgetConfigStore: SettingsFieldStore = {
	read: ( rootId, keys ) => {
		const config = readWidgetConfig( rootId );

		return Object.fromEntries( keys.map( ( key ) => [ key, config[ key ] ?? null ] ) );
	},
	write: ( rootId, props ) =>
		writeWidgetConfig( rootId, { ...readWidgetConfig( rootId ), ...( props as WidgetConfig ) } ),
};
