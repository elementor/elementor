import { getContainerWidgetMarker, type V1Element } from '@elementor/editor-elements';
import { hasProInstalled } from '@elementor/utils';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';

export type WidgetCanvasState = 'render' | 'promotion' | 'hidden';

export type WidgetHandler = {
	getCanvasState: ( widgetId: string ) => WidgetCanvasState;
};

export const WIDGET_GROUPS = {
	core: 'elementor/core',
	pro: 'elementor/pro',
	site: 'elementor/site',
} as const;

const ID_SEPARATOR = '/';

const registryHandler: WidgetHandler = {
	getCanvasState: ( widgetId ) => ( getCompositeWidgetDefinition( widgetId ) ? 'render' : 'hidden' ),
};

// An installed Pro that doesn't override this handler is too old to know these widgets.
const advancedHandler: WidgetHandler = {
	getCanvasState: () => ( hasProInstalled() ? 'hidden' : 'promotion' ),
};

const handlers = new Map< string, WidgetHandler >();

resetWidgetHandlers();

export function resetWidgetHandlers() {
	handlers.clear();
	handlers.set( WIDGET_GROUPS.core, registryHandler );
	handlers.set( WIDGET_GROUPS.pro, advancedHandler );
	handlers.set( WIDGET_GROUPS.site, advancedHandler );
}

export function registerWidgetHandler( group: string, handler: WidgetHandler ) {
	handlers.set( group, handler );
}

export function getWidgetGroup( widgetId: string ): string {
	return widgetId.split( ID_SEPARATOR ).slice( 0, 2 ).join( ID_SEPARATOR );
}

export function getWidgetHandler( widgetId: string ): WidgetHandler {
	return handlers.get( getWidgetGroup( widgetId ) ) ?? registryHandler;
}

export function getPlaceholderState( model: V1Element[ 'model' ] ): Exclude< WidgetCanvasState, 'render' > | null {
	const marker = getContainerWidgetMarker( { model } );

	if ( ! marker ) {
		return null;
	}

	const state = getWidgetHandler( marker.id ).getCanvasState( marker.id );

	return state === 'render' ? null : state;
}
