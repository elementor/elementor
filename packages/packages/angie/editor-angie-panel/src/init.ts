import { registerAngieCloseHandler, registerAngiePanelOpener } from '@elementor/editor-angie';
import { closeFloatingPanel, openFloatingPanel, registerFloatingPanel } from '@elementor/editor-floating-panels';

import { ANGIE_PANEL_ID } from './constants';
import { registerAppBarAngieToggle } from './editor-app-bar';
import { angiePanel } from './editor-panel';
import { restoreSharedSidebarOpenState } from './restore-shared-sidebar-open-state';

export function init(): void {
	registerAngieCloseHandler( () => closeFloatingPanel( ANGIE_PANEL_ID ) );
	registerAngiePanelOpener( () => openFloatingPanel( ANGIE_PANEL_ID ) );
	registerFloatingPanel( angiePanel.panel );
	registerAppBarAngieToggle();
	restoreSharedSidebarOpenState();
}
