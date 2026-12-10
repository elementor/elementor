import * as React from 'react';
import { useSyncExternalStore } from 'react';
import { getElementsPanelSelection, subscribeToElementsPanelSelection } from '@elementor/editor-elements-panel';
import { __privateUseListenTo as useListenTo, routeCloseEvent, routeOpenEvent } from '@elementor/editor-v1-adapters';

import {
	ATOMIC_PANEL_ROUTE,
	ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX,
	isWidgetsPanelActive,
} from '../utils/is-widgets-panel-active';
import { ProSetupPanelPromo } from './pro-setup-panel-promo';

// Rendered through the notice portal, which only mounts once V1 is ready.
const WIDGETS_PANEL_EVENTS = [
	routeOpenEvent( ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX ),
	routeCloseEvent( ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX ),
	routeOpenEvent( ATOMIC_PANEL_ROUTE ),
	routeCloseEvent( ATOMIC_PANEL_ROUTE ),
];

export function ProSetupNotice() {
	const selection = useSyncExternalStore( subscribeToElementsPanelSelection, getElementsPanelSelection );
	const isActive = useListenTo( WIDGETS_PANEL_EVENTS, isWidgetsPanelActive, [ selection ] );

	if ( ! isActive || ! window.elementor?.config?.proSetupPromotion ) {
		return null;
	}

	return <ProSetupPanelPromo />;
}
