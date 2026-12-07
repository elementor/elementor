import { canUseAngiePluginSidebar, isAngieEnabled } from '@elementor/editor-angie';
import { closeFloatingPanel, openFloatingPanel } from '@elementor/editor-floating-panels';

import { ANGIE_PANEL_ID } from './constants';
import { readSidebarState, SIDEBAR_STATE_CLOSED, SIDEBAR_STATE_OPEN } from './sidebar-state';

export const restoreSharedSidebarOpenState = (): void => {
	if ( ! isAngieEnabled() || canUseAngiePluginSidebar() ) {
		closeFloatingPanel( ANGIE_PANEL_ID );
		return;
	}

	const state = readSidebarState();

	if ( state === SIDEBAR_STATE_OPEN ) {
		openFloatingPanel( ANGIE_PANEL_ID );
		return;
	}

	if ( state === SIDEBAR_STATE_CLOSED ) {
		closeFloatingPanel( ANGIE_PANEL_ID );
	}
};
