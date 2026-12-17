import { useSyncExternalStore } from 'react';
import { getElementsPanelSelection, subscribeToElementsPanelSelection } from '@elementor/editor-elements-panel';
import {
	__privateUseListenTo as useListenTo,
	routeCloseEvent,
	routeOpenEvent,
	v1ReadyEvent,
	windowEvent,
} from '@elementor/editor-v1-adapters';

import { ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT } from '../consts';
import { getElementsPanelNoticeContainer } from '../utils/get-notice-container';

const ELEMENTS_PANEL_ROUTE_PREFIX = 'panel/elements/';
const ATOMIC_PANEL_ROUTE_PREFIX = 'panel/v2';

export function useElementsPanelNoticeContainer() {
	useSyncExternalStore( subscribeToElementsPanelSelection, getElementsPanelSelection );

	return useListenTo(
		[
			v1ReadyEvent(),
			routeOpenEvent( ELEMENTS_PANEL_ROUTE_PREFIX ),
			routeCloseEvent( ELEMENTS_PANEL_ROUTE_PREFIX ),
			routeOpenEvent( ATOMIC_PANEL_ROUTE_PREFIX ),
			routeCloseEvent( ATOMIC_PANEL_ROUTE_PREFIX ),
			windowEvent( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT ),
		],
		getElementsPanelNoticeContainer
	);
}
