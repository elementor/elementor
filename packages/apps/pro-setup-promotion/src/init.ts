import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { subscribeToElementsPanelSelection } from '@elementor/editor-elements-panel';
import {
	ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT,
	ensureLegacyElementsPanelNoticeAreaClass,
	getElementsPanelNoticeContainer,
} from '@elementor/editor-elements-panel-notice';
import {
	__privateListenTo as listenTo,
	routeCloseEvent,
	routeOpenEvent,
	v1ReadyEvent,
	windowEvent,
} from '@elementor/editor-v1-adapters';

import { ProSetupPanelPromo } from './components/pro-setup-panel-promo';
import {
	ATOMIC_PANEL_ROUTE,
	ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX,
	isWidgetsPanelActive,
} from './utils/is-widgets-panel-active';
import { showConnectSuccessNotificationAfterReloadIfPending } from './utils/post-reload-connect-success-notification';
import { PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM } from './utils/pro-setup-query-params';

let reactRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;

function unmountNotice() {
	reactRoot?.unmount();
	reactRoot = null;
	mountedContainer = null;
}

function mountNotice() {
	if ( ! isWidgetsPanelActive() || ! window.elementor?.config?.proSetupPromotion ) {
		unmountNotice();
		return;
	}

	const container = getElementsPanelNoticeContainer();

	if ( ! container ) {
		unmountNotice();
		return;
	}

	if ( mountedContainer !== container ) {
		unmountNotice();
		reactRoot = createRoot( container );
		mountedContainer = container;
	}

	reactRoot?.render( React.createElement( ProSetupPanelPromo ) );
}

function syncNoticeWithActiveRoute() {
	if ( isWidgetsPanelActive() ) {
		mountNotice();
	} else {
		unmountNotice();
	}
}

let isNoticeSyncScheduled = false;

// These events can fire inside another React root's commit (e.g. the atomic panel `open()` switches the route from
// an effect, and `ElementsTab` announces its notice slot from an effect). Unmounting our root there makes React warn
// about a synchronous unmount during render, so sync once the current call stack unwinds instead.
function scheduleNoticeSync() {
	if ( isNoticeSyncScheduled ) {
		return;
	}

	isNoticeSyncScheduled = true;

	queueMicrotask( () => {
		isNoticeSyncScheduled = false;
		syncNoticeWithActiveRoute();
	} );
}

function stripConnectReloadQueryParam() {
	try {
		const url = new URL( window.location.href );

		if ( ! url.searchParams.has( PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM ) ) {
			return;
		}

		url.searchParams.delete( PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM );
		window.history.replaceState( null, '', url.toString() );
	} catch {
		// ignore
	}
}

export function init() {
	listenTo( v1ReadyEvent(), () => {
		ensureLegacyElementsPanelNoticeAreaClass();
		stripConnectReloadQueryParam();
		showConnectSuccessNotificationAfterReloadIfPending();
		syncNoticeWithActiveRoute();
	} );
	listenTo(
		[
			routeOpenEvent( ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX ),
			routeCloseEvent( ELEMENTS_PANEL_ROUTE_EVENTS_PREFIX ),
			routeOpenEvent( ATOMIC_PANEL_ROUTE ),
			routeCloseEvent( ATOMIC_PANEL_ROUTE ),
		],
		scheduleNoticeSync
	);
	subscribeToElementsPanelSelection( scheduleNoticeSync );
	listenTo( windowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT ), scheduleNoticeSync );
}
